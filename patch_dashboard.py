import re

with open(r'C:\Dev\mangocls_api\app\services\dashboard.py', 'r', encoding='utf-8') as f:
    content = f.read()

new_get_mango_stats = '''async def get_mango_stats(
    db: AsyncSession,
    user_id: str,
    period: str = "30d",
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    specific_date: Optional[date] = None,
) -> dict:
    d_start, d_end = _date_range(period, start_date, end_date, specific_date)

    counts = await _live_mango_counts(db, user_id, d_start, d_end)

    return {
        "ripe": counts["ripe"], "unripe": counts["unripe"], "healthy": counts["healthy"], "defect": counts["defect"],
        "period_start": d_start.isoformat(),
        "period_end": d_end.isoformat(),
    }'''

content = re.sub(r'async def get_mango_stats\(.*?\).*?return \{.*?\}', new_get_mango_stats, content, flags=re.DOTALL)

with open(r'C:\Dev\mangocls_api\app\services\dashboard.py', 'w', encoding='utf-8') as f:
    f.write(content)
