"""Comprehensive tests for Advisor scoring, query parsing, budget/brackets, and DuckDuckGo web search."""

from __future__ import annotations

from unittest.mock import patch

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.api.routes.advisor import AdvisorQuery, recommend_products
from app.database import Base
from app.models.product import Product
from app.scripts.seed_products import SEED_PRODUCTS
from app.services.web_search import search_products_india


def _all_low_except(**high: int) -> dict[str, int]:
    base = {
        "sound_quality": 1,
        "noise_cancellation": 1,
        "bass": 1,
        "battery_life": 1,
        "comfort": 1,
        "microphone": 1,
        "connectivity": 1,
        "value": 1,
    }
    base.update(high)
    return base


def test_user_reported_comfort_value_connectivity_priorities() -> None:
    """User sets comfort=5, value=5, connectivity=5 -> should NOT surface ₹26,990 ANC/battery reasons."""
    interests = _all_low_except(comfort=5, value=5, connectivity=5)
    res = search_products_india(interests=interests, enable_live_ddg=False)
    top3 = res["matches"][:3]
    assert len(top3) == 3

    # Top matches should be high-value / comfortable / strong-connectivity models, not ₹25k+ flagships
    assert all(item["price_inr"] < 20000 for item in top3), [i["name"] for i in top3]
    for item in top3:
        reason = item["match_reason"].lower()
        assert "active noise cancellation" not in reason
        assert "comfort" in reason or "value" in reason or "wireless" in reason or "latency" in reason


def test_every_single_priority_dimension_drives_reason_and_ranking() -> None:
    """Every one of the 8 priority sliders independently influences top recommendation & match_reason."""
    expected_keywords = {
        "sound_quality": ("acoustic", "clarity"),
        "noise_cancellation": ("noise cancellation", "anc"),
        "bass": ("bass",),
        "battery_life": ("battery", "playtime"),
        "comfort": ("comfort", "wear"),
        "microphone": ("microphone", "calling"),
        "connectivity": ("wireless", "latency", "bluetooth"),
        "value": ("value",),
    }
    for dim, keywords in expected_keywords.items():
        res = search_products_india(interests=_all_low_except(**{dim: 5}), enable_live_ddg=False)
        top = res["matches"][0]
        reason_lower = top["match_reason"].lower()
        assert any(kw in reason_lower for kw in keywords), (
            f"Dimension {dim!r} missing from top reason: {top['match_reason']}"
        )


def test_query_text_extracts_budget_category_and_concepts() -> None:
    """Free-text queries extract category, inline budget, and use-case focus cleanly."""
    # Quick idea 1: ANC under ₹8,000
    r1 = search_products_india(
        query_text="Best active noise cancelling under ₹8,000 for frequent train travel",
        enable_live_ddg=False,
    )
    assert r1["matches"]
    assert all(m["price_inr"] <= 8000 for m in r1["matches"])
    assert r1["applied_filters"]["max_price"] == 8000.0

    # Quick idea 2: Gym workout earbuds
    r2 = search_products_india(
        query_text="Gym workout earbuds with punchy bass and sweat resistance",
        enable_live_ddg=False,
    )
    assert r2["matches"]
    assert all(m["category"] == "earbuds" for m in r2["matches"])

    # Quick idea 3: Over-ear headphones for office calls
    r3 = search_products_india(
        query_text="Comfortable over-ear headphones with clear mic for office calls",
        enable_live_ddg=False,
    )
    assert r3["matches"]
    assert all(m["category"] == "headphones" for m in r3["matches"])

    # Inline 'earphones under 3k'
    r4 = search_products_india(
        query_text="best earphones under 3k with good mic",
        enable_live_ddg=False,
    )
    assert r4["matches"]
    assert all(m["category"] == "earbuds" and m["price_inr"] <= 3000 for m in r4["matches"])

    # Inline 'between 2500 and 4500'
    r5 = search_products_india(
        query_text="headphones between 2500 and 4500",
        enable_live_ddg=False,
    )
    assert r5["matches"]
    assert all(m["category"] == "headphones" and 2500 <= m["price_inr"] <= 4500 for m in r5["matches"])


def test_all_brackets_and_custom_budgets() -> None:
    """Category x Bracket x Custom Budget combinations behave strictly."""
    for cat in ("all", "earbuds", "headphones"):
        for bracket in ("all", "budget", "mid", "premium"):
            res = search_products_india(category=cat, price_bracket=bracket, enable_live_ddg=False)
            assert res["matches"]
            for m in res["matches"]:
                if cat != "all":
                    assert m["category"] == cat
                if bracket == "budget":
                    assert m["price_inr"] < 2500
                elif bracket == "mid":
                    assert 2500 <= m["price_inr"] <= 8000
                elif bracket == "premium":
                    assert m["price_inr"] > 8000

    # Swapped min/max normalizes cleanly and overrides bracket
    swapped = search_products_india(
        price_bracket="budget",
        min_price=5000,
        max_price=2500,
        enable_live_ddg=False,
    )
    assert swapped["matches"]
    assert all(2500 <= m["price_inr"] <= 5000 for m in swapped["matches"])

    # Impossible narrow budget never leaks out-of-range fallback products
    impossible = search_products_india(min_price=100, max_price=250, enable_live_ddg=False)
    assert impossible["matches"] == []
    assert impossible["fallback_applied"] is True


def test_live_duckduckgo_integration_merges_and_filters_web_products() -> None:
    """Mocked DuckDuckGo live hits add real internet products and enrich catalog URLs."""
    fake_hits = [
        {
            "title": "CMF Buds Pro 2 Wireless Earbuds with 50dB ANC - Flipkart",
            "href": "https://www.flipkart.com/cmf-buds-pro-2/p/itm123",
            "body": "Buy CMF Buds Pro 2 at ₹4,299 in India. 50dB Hybrid ANC, LDAC, Bluetooth 5.3 Multipoint, 43h battery.",
        },
        {
            "title": "Sennheiser Accentum Plus Wireless Headphones - Amazon.in",
            "href": "https://www.amazon.in/dp/B0CR12345",
            "body": "Price ₹14,990. 50 hours battery, Adaptive ANC, aptX Adaptive, lightweight comfort.",
        },
        {
            "title": "Top 10 Best Earbuds in India 2026 Buying Guide",
            "href": "https://example.com/blog/best-earbuds",
            "body": "Compare earbuds under ₹5,000 in India.",
        },
        {
            "title": "OnePlus Buds 3 TWS Earbuds - Amazon.in",
            "href": "https://www.amazon.in/dp/B0LIVEONEPLUS",
            "body": "OnePlus Buds 3 at ₹5,499 with 49dB ANC and LHDC.",
        },
    ]

    with patch("app.services.web_search.search_live_ddg", return_value=fake_hits):
        res = search_products_india(
            category="earbuds",
            min_price=3000,
            max_price=6000,
            enable_live_ddg=True,
        )

    assert res["source"] == "duckduckgo_live_market"
    assert res["live_web_count"] == len(fake_hits) * 2  # 2 concurrent DDG queries
    names = [m["name"] for m in res["matches"]]
    # Newly discovered CMF Buds Pro 2 (earbuds, ₹4,299) MUST be included
    assert any("CMF Buds Pro 2" in n for n in names), names
    # Sennheiser Accentum Plus (headphones, ₹14,990) MUST be filtered out by category & budget
    assert not any("Accentum Plus" in n for n in names), names
    # Generic listicle blog MUST be ignored
    assert not any("Buying Guide" in n for n in names), names
    # Catalog match OnePlus Buds 3 gets enriched with live_web_verified
    op3 = next(m for m in res["matches"] if m["name"] == "OnePlus Buds 3")
    assert op3.get("live_web_verified") is True
    assert op3["url"] == "https://www.amazon.in/dp/B0LIVEONEPLUS"


def test_dataset_mode_priority_weights_and_query_parsing() -> None:
    """Dataset mode (/api/advisor/recommend) honors non-linear priority weights and query constraints."""
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(engine)
    Session = sessionmaker(bind=engine)
    db = Session()
    try:
        for p in SEED_PRODUCTS:
            db.add(
                Product(
                    asin=p["asin"],
                    title=p["title"],
                    product_category=p["product_category"],
                    price_inr=p["price_inr"],
                    corrected_score=p["corrected_score"],
                    star_average=p["star_average"],
                    uncertainty=p["uncertainty"],
                    review_count=p["review_count"],
                    aspect_summary=p["aspect_summary"],
                )
            )
        db.commit()

        res = recommend_products(
            AdvisorQuery(
                query_text="earbuds under 6000",
                interests=_all_low_except(comfort=5, value=5, connectivity=5),
            ),
            db,
        )
        assert res["total_matches"] > 0
        for rec in res["recommendations"]:
            assert rec["category"] == "earbuds"
            assert rec["price_inr"] <= 6000.0
    finally:
        db.close()
