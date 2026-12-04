import os
import time
import shutil
from google import genai
from PIL import Image
from tqdm import tqdm

def main():
    print("============================================")
    print("  Image Segregation Script using Gemini AI  ")
    print("============================================")
    api_key = input("Please enter your Gemini API key (it will not be saved): ").strip()
    
    if not api_key:
        print("API key cannot be empty. Exiting...")
        return
        
    client = genai.Client(api_key=api_key)

    base_dir = r"d:\Gota_Patti_Creation"
    source_dir = os.path.join(base_dir, "VIVOY100A")
    
    categories = [
        "Bajjot_Giddi",
        "Lehnga",
        "Pankhi",
        "Potli",
        "Rajputi_Poshakh",
        "Saaree",
        "Thaal_Cover",
        "iidani",
        "salvar_Suit"
    ]
    
    # Ensure source directory exists
    if not os.path.exists(source_dir):
        print(f"Source directory {source_dir} not found.")
        return

    # Create unknown directory for images that don't match or fail
    unknown_dir = os.path.join(base_dir, "Unknown")
    os.makedirs(unknown_dir, exist_ok=True)

    valid_extensions = {".jpg", ".jpeg", ".png", ".webp"}
    images_to_process = [f for f in os.listdir(source_dir) if os.path.splitext(f)[1].lower() in valid_extensions]

    if not images_to_process:
        print(f"No valid images found in {source_dir} to process.")
        return

    print(f"Found {len(images_to_process)} images to process. Starting classification...")
    
    prompt = f"""
    Analyze this image of a product and classify it into exactly ONE of the following categories:
    {', '.join(categories)}.
    
    Important rules:
    - Respond ONLY with the exact category name.
    - If you are completely unsure or it is not any of these products, respond with 'Unknown'.
    - Do NOT add any extra text, punctuation, or explanation.
    """

    for filename in tqdm(images_to_process, desc="Segregating images"):
        file_path = os.path.join(source_dir, filename)
        
        try:
            # Open the image using PIL
            img = Image.open(file_path)
            
            # Convert to RGB to prevent issues with image modes like RGBA or CMYK
            if img.mode != 'RGB':
                img = img.convert('RGB')
            
            # Generate content
            response = client.models.generate_content(
                model='gemini-3.1-flash-lite',
                contents=[prompt, img]
            )
            
            # Clean up response text to ensure it matches exactly
            predicted_category = response.text.strip().replace('.', '').replace('\'', '').replace('"', '')
            
            target_folder = None
            for cat in categories:
                if cat.lower() == predicted_category.lower():
                    target_folder = cat
                    break
            
            # Move the image
            if target_folder:
                dest_dir = os.path.join(base_dir, target_folder)
                os.makedirs(dest_dir, exist_ok=True)
                dest_path = os.path.join(dest_dir, filename)
                shutil.move(file_path, dest_path)
            else:
                dest_path = os.path.join(unknown_dir, filename)
                shutil.move(file_path, dest_path)

            # Sleep to respect Gemini API rate limits (15 Requests Per Minute for free tier)
            # Note: You can reduce this to 0 if you are on a paid tier.
            time.sleep(4)
            
        except Exception as e:
            print(f"\nError processing {filename}: {e}")
            # If rate limited or network error, wait a bit before continuing
            time.sleep(10)

    print("\nFinished segregating all images!")

if __name__ == "__main__":
    main()
