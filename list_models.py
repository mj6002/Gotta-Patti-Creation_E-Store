import sys
from google import genai

def main():
    api_key = "AQ.Ab8RN6Lqh0zLtTU0--HRON0EVc3g4ILMzCmWNw9rkTOxupy6lA"
    client = genai.Client(api_key=api_key)
    
    print("Available Models:")
    for m in client.models.list():
        print(f"- {m.name}")

if __name__ == "__main__":
    main()
