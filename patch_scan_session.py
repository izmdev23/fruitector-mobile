import re

with open(r'C:\Dev\mangocls_api\app\services\scan_session.py', 'r', encoding='utf-8') as f:
    content = f.read()

# remove import
content = re.sub(r'from app\.services\.dashboard import upsert_daily_stat\n', '', content)

# remove usage
content = re.sub(r'    # Persist scan counts into daily_scan_stats\n    await upsert_daily_stat\(db, user_id, today, ripe, unripe, healthy, defect\)\n', '', content)

with open(r'C:\Dev\mangocls_api\app\services\scan_session.py', 'w', encoding='utf-8') as f:
    f.write(content)
