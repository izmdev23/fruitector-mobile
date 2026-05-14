import re

with open(r'C:\Dev\mangocls_api\app\services\dashboard.py', 'r', encoding='utf-8') as f:
    content = f.read()

new_get_sales_per_day = '''async def get_sales_per_day(db: AsyncSession, user_id: str, period: str = "7d") -> list[dict]:
    today = date.today()
    days = 1 if period == "1d" else 30 if period == "30d" else 7
    d_start = today - timedelta(days=days - 1)

    result = await db.execute(
        select(InventoryStock.date_added, func.sum(InventoryStock.sold_weight * InventoryStock.selling_price_per_kg))
        .where(InventoryStock.user_id == user_id, InventoryStock.date_added >= d_start, InventoryStock.date_added <= today)
        .group_by(InventoryStock.date_added)
        .order_by(InventoryStock.date_added)
    )
    sales_map = {r[0]: float(r[1]) for r in result.all()}

    return [
        {"date": (d_start + timedelta(days=i)).isoformat(), "revenue": sales_map.get(d_start + timedelta(days=i), 0.0)}
        for i in range(days)
    ]
'''

content = re.sub(r'async def get_sales_per_day\(.*?\).*?return \[.*?\]\n', new_get_sales_per_day, content, flags=re.DOTALL)

with open(r'C:\Dev\mangocls_api\app\services\dashboard.py', 'w', encoding='utf-8') as f:
    f.write(content)
