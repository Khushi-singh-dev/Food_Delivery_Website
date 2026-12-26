import biryaniImage from "../img/chicken-biryani.webp";
import burgerImage from "../img/burger.png";
import dosaImage from "../img/dosa.png";
import friesImage from "../img/fries.png";
import healthyImage from "../img/healthy.jpg";
import iceCreamImage from "../img/ice-cream.png";
import momosImage from "../img/momos.png";
import paneerImage from "../img/paneer-tikka.png";
import pastaImage from "../img/pasta.png";
import pizzaImage from "../img/pizza.png";

export { paneerImage, pizzaImage };

export const sampleDishes = [
  { id: "smash-burger", name: "Classic smash burger", description: "Double patty, melty cheddar, house sauce", price: 189, rating: 0, reviewCount: 0, time: "20–25 min", tag: "Sample", category: "Burgers", image: burgerImage, restaurantId: "yumlicious-kitchen", isPopular: true },
  { id: "margherita-pizza", name: "Garden Margherita", description: "Basil, mozzarella & slow-roasted tomato", price: 249, rating: 0, reviewCount: 0, time: "25–30 min", tag: "Sample", category: "Pizza", image: pizzaImage, restaurantId: "yumlicious-kitchen", isPopular: true },
  { id: "paneer-tikka", name: "Paneer tikka bowl", description: "Smoky paneer, crisp greens, mint chutney", price: 219, rating: 0, reviewCount: 0, time: "20–25 min", tag: "Sample", category: "Healthy", image: paneerImage, restaurantId: "yumlicious-kitchen" },
  { id: "chicken-biryani", name: "Dum chicken biryani", description: "Slow-cooked rice, tender chicken, warm spices", price: 279, rating: 0, reviewCount: 0, time: "30–35 min", tag: "Sample", category: "Indian", image: biryaniImage, restaurantId: "yumlicious-kitchen", isPopular: true },
  { id: "momos", name: "Street-style momos", description: "Steamed veggie dumplings, chilli dip", price: 129, rating: 0, reviewCount: 0, time: "20–25 min", tag: "Sample", category: "Indian", image: momosImage, restaurantId: "yumlicious-kitchen", isPopular: true },
  { id: "masala-dosa", name: "Crispy masala dosa", description: "Golden dosa, spiced potato, coconut chutney", price: 149, rating: 0, reviewCount: 0, time: "25–30 min", tag: "Sample", category: "Indian", image: dosaImage, restaurantId: "yumlicious-kitchen" },
  { id: "alfredo-pasta", name: "Creamy Alfredo pasta", description: "Silky parmesan sauce, herbs, cracked pepper", price: 229, rating: 0, reviewCount: 0, time: "20–25 min", tag: "Sample", category: "Pasta", image: pastaImage, restaurantId: "yumlicious-kitchen", isPopular: true },
  { id: "loaded-fries", name: "Loaded masala fries", description: "Crispy fries, house masala, tangy dip", price: 119, rating: 0, reviewCount: 0, time: "15–20 min", tag: "Sample", category: "Sides", image: friesImage, restaurantId: "yumlicious-kitchen", isPopular: true },
  { id: "green-goddess", name: "Green goddess bowl", description: "Seasonal greens, grains, lemon dressing", price: 199, rating: 0, reviewCount: 0, time: "20–25 min", tag: "Sample", category: "Healthy", image: healthyImage, restaurantId: "yumlicious-kitchen" },
  { id: "berry-gelato", name: "Berry swirl gelato", description: "Cool, creamy, made for the last bite", price: 99, rating: 0, reviewCount: 0, time: "15–20 min", tag: "Sample", category: "Desserts", image: iceCreamImage, restaurantId: "yumlicious-kitchen" },
];
