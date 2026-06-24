import os
import requests
import random
import urllib.parse
from datetime import datetime

class ImageService:
    def __init__(self, output_dir: str = "static/generations"):
        self.output_dir = output_dir
        os.makedirs(self.output_dir, exist_ok=True)

    def generate_image(self, prompt: str) -> str:
        """
        Generates an image via Pollinations.ai API, saves it locally inside static/generations,
        and returns the relative web URL.
        """
        try:
            # Clean prompt and encode for safety
            encoded_prompt = urllib.parse.quote(prompt.strip())
            seed = random.randint(1, 999999)
            url = f"https://image.pollinations.ai/prompt/{encoded_prompt}?width=1024&height=1024&nologo=true&private=true&seed={seed}"
            
            # Request image from Pollinations AI
            response = requests.get(url, timeout=30)
            if response.status_code == 200:
                # Create output folder if it doesn't exist
                os.makedirs(self.output_dir, exist_ok=True)
                
                # Generate unique filename
                timestamp = int(datetime.now().timestamp())
                filename = f"gen_{timestamp}_{random.randint(1000, 9999)}.jpg"
                filepath = os.path.join(self.output_dir, filename)
                
                with open(filepath, "wb") as f:
                    f.write(response.content)
                
                # Return the path to be served statically
                return f"/static/generations/{filename}"
            else:
                raise Exception(f"Pollinations API returned status code {response.status_code}")
        except Exception as e:
            print(f"Error generating image: {e}")
            raise e
