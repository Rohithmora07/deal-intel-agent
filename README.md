# DealPulse AI

## Backend

```powershell
cd E:\Hack_with_HYD\deal-intel-agent\backend
py -m pip install -r requirements.txt
if (!(Test-Path .env)) { Copy-Item .env.example .env }
# Set real GROQ_API_KEY and HINDSIGHT_API_KEY values in .env
py seed_data.py
py -m uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

The backend runs at `http://127.0.0.1:8000`.

## Frontend

```powershell
cd E:\Hack_with_HYD\deal-intel-agent\frontend
npm install
npm run dev
```
