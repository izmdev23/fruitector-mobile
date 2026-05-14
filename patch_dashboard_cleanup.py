import re

with open(r'C:\Dev\mangocls_api\app\services\dashboard.py', 'r', encoding='utf-8') as f:
    content = f.read()

content = re.sub(r'async def _frozen_mango_counts.*?\}', '', content, flags=re.DOTALL)
content = re.sub(r'async def _is_day_frozen.*?return result\.scalar_one_or_none\(\) is not None', '', content, flags=re.DOTALL)
content = re.sub(r'async def upsert_daily_stat.*?return stat', '', content, flags=re.DOTALL)
content = re.sub(r'async def snapshot_today.*?overwrite=True,\n    \)', '', content, flags=re.DOTALL)

with open(r'C:\Dev\mangocls_api\app\services\dashboard.py', 'w', encoding='utf-8') as f:
    f.write(content)
