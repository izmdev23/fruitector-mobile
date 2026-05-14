import re

with open(r'C:\Dev\mangocls_api\main.py', 'r', encoding='utf-8') as f:
    content = f.read()

# remove scheduler imports
content = re.sub(r'from apscheduler.*?CronTrigger\n', '', content, flags=re.DOTALL)
content = re.sub(r'from app.services.dashboard import snapshot_today\n', '', content)

# remove _nightly_snapshot
content = re.sub(r'async def _nightly_snapshot\(\):.*?print\(f"\[Scheduler\] Nightly snapshot failed: \{e\}"\)\n\n', '', content, flags=re.DOTALL)

content = re.sub(r'scheduler = AsyncIOScheduler\(\)\n\n', '', content)

# update lifespan
new_lifespan = '''@asynccontextmanager
async def lifespan(app: FastAPI):
    yield'''

content = re.sub(r'@asynccontextmanager\nasync def lifespan.*?yield\n    scheduler\.shutdown\(\)', new_lifespan, content, flags=re.DOTALL)

with open(r'C:\Dev\mangocls_api\main.py', 'w', encoding='utf-8') as f:
    f.write(content)
