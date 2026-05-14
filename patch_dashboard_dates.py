import re

with open(r'C:\Dev\mangocls_api\app\services\dashboard.py', 'r', encoding='utf-8') as f:
    content = f.read()

# Replace Mango.scanned_at with InventoryStock.date_added
content = re.sub(r'cast\(Mango.scanned_at, Date\)', 'InventoryStock.date_added', content)

with open(r'C:\Dev\mangocls_api\app\services\dashboard.py', 'w', encoding='utf-8') as f:
    f.write(content)
