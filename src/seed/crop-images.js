// Genuine crop photographs hosted on Wikimedia Commons (direct thumb URLs).
// Keep this map in sync with krishihaat-client/src/lib/crop-images.js.
export const CROP_PHOTOS = {
  "Himsagar Mango":
    "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a2/Mango_Himsagar_Asit_ftg.jpg/960px-Mango_Himsagar_Asit_ftg.jpg",
  "Fazli Mango":
    "https://upload.wikimedia.org/wikipedia/commons/thumb/b/b8/Fazli_Mango.jpg/960px-Fazli_Mango.jpg",
  "Dinajpur Lychee":
    "https://upload.wikimedia.org/wikipedia/commons/thumb/f/f0/Fresh_lychees_displayed_for_sale_at_Mirpur-1%2C_Dhaka.jpg/960px-Fresh_lychees_displayed_for_sale_at_Mirpur-1%2C_Dhaka.jpg",
  "Country Guava":
    "https://upload.wikimedia.org/wikipedia/commons/thumb/5/54/Guava_01.jpg/960px-Guava_01.jpg",
  "Sundarbans Honey":
    "https://upload.wikimedia.org/wikipedia/commons/thumb/3/34/Dipper_stick_and_honey_in_a_jar.jpg/960px-Dipper_stick_and_honey_in_a_jar.jpg",
  Hilsa: "https://upload.wikimedia.org/wikipedia/commons/thumb/9/99/Ilish_%28Hilsa%29_fish.JPG/960px-Ilish_%28Hilsa%29_fish.JPG",
  "Chinigura Rice":
    "https://upload.wikimedia.org/wikipedia/commons/thumb/6/6e/Uncooked_ST25_rice_on_bamboo_surface.jpg/960px-Uncooked_ST25_rice_on_bamboo_surface.jpg",
  "Munshiganj Potato":
    "https://upload.wikimedia.org/wikipedia/commons/thumb/1/16/Irish_potatoes_in_a_sack_in_a_market.jpg/960px-Irish_potatoes_in_a_sack_in_a_market.jpg",
  "Winter Tomato":
    "https://upload.wikimedia.org/wikipedia/commons/thumb/2/23/Tomatoes_at_a_market_in_Maracaibo.jpg/960px-Tomatoes_at_a_market_in_Maracaibo.jpg",
  "Native Turmeric":
    "https://upload.wikimedia.org/wikipedia/commons/thumb/f/fd/Organic_Turmeric_Rhizome_%28Root%29.jpg/960px-Organic_Turmeric_Rhizome_%28Root%29.jpg",
};

export const cropPhoto = (cropName) => CROP_PHOTOS[cropName] || "";
