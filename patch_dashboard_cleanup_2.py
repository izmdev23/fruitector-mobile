import re

with open(r'C:\Dev\mangocls_api\app\services\dashboard.py', 'r', encoding='utf-8') as f:
    content = f.read()

content = re.sub(r'        stat\.ripe_count = ripe.*?return stat\n\n\n\n\n', '', content, flags=re.DOTALL)
content = re.sub(r'from app.models.daily_scan_stat import DailyScanStat\n', '', content)

with open(r'C:\Dev\mangocls_api\app\services\dashboard.py', 'w', encoding='utf-8') as f:
    f.write(content)
