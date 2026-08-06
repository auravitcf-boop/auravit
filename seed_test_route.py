import os
import asyncio
import json
from urllib.request import Request, urllib
import http.client

# Hand-rolling a simple supabase request because the library might not be in the sandbox or configured correctly
# Actually, I can use the environment variables provided in the prompt context.

url = os.environ.get("VITE_SUPABASE_URL", "").replace("https://", "")
key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY")

if not url or not key:
    print("Missing Supabase URL or Service Role Key")
    # Try to find them in .env if available
    exit(1)

def supabase_request(method, path, body=None):
    conn = http.client.HTTPSConnection(url)
    headers = {
        "apikey": key,
        "Authorization": f"Bearer {key}",
        "Content-Type": "application/json",
        "Prefer": "return=representation"
    }
    conn.request(method, f"/rest/v1{path}", json.dumps(body) if body else None, headers)
    response = conn.getresponse()
    data = response.read()
    conn.close()
    return json.loads(data)

async def main():
    # 1. Get user ID
    profiles = supabase_request("GET", "/profiles?email=eq.pedrquo@gmail.com&select=id")
    if not profiles:
        print("User not found in profiles")
        return
    user_id = profiles[0]['id']
    print(f"User ID: {user_id}")

    # 2. Upsert deliverer
    deliverer = supabase_request("POST", "/deliverers", {
        "name": "Pedro Teste",
        "active": True,
        "auth_user_id": user_id
    })
    deliverer_id = deliverer[0]['id']
    print(f"Deliverer ID: {deliverer_id}")

    # 3. Create route
    import uuid
    token = str(uuid.uuid4())
    route = supabase_request("POST", "/delivery_routes", {
        "deliverer_id": deliverer_id,
        "name": "Rota de Teste Funcional",
        "route_date": "2026-08-06",
        "released": True,
        "secure_token": token
    })
    route_id = route[0]['id']
    print(f"Route created: {route_id} with token {token}")

    # 4. Add stop
    supabase_request("POST", "/delivery_route_stops", {
        "route_id": route_id,
        "client_name": "Cliente Teste",
        "whatsapp": "5511999999999",
        "address": "Rua de Teste, 123 - Centro, São Paulo - SP",
        "amount": 150.00,
        "payment_method": "pix",
        "position": 0,
        "done": False
    })
    print("Stop added.")
    print(f"\nLink da rota funcional: http://localhost:8080/rotas?token={token}")

if __name__ == "__main__":
    asyncio.run(main())
