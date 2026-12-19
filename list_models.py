import os
import sys
from google import genai

def main():
    api_key = os.environ.get("GEMINI_API_KEY")
    if not api_key:
        sys.exit("Set the GEMINI_API_KEY environment variable before running this script.")
    client = genai.Client(api_key=api_key)
    
    print("Available Models:")
    for m in client.models.list():
        print(f"- {m.name}")

if __name__ == "__main__":
    main()
