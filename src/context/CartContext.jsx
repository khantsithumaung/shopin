import { createContext, useContext, useEffect, useState } from "react";
import {
  collection,
  onSnapshot,
  doc,
  setDoc,
  deleteDoc,
  increment,
  writeBatch,
  addDoc,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "./AuthContext";

const CartContext = createContext(null);
export const useCart = () => useContext(CartContext);

// Cart lives at users/{uid}/cart/{productId}
export function CartProvider({ children }) {
  const { user } = useAuth();
  const [items, setItems] = useState([]);

  useEffect(() => {
    if (!user) {
      setItems([]);
      return;
    }
    return onSnapshot(collection(db, "users", user.uid, "cart"), (snap) =>
      setItems(snap.docs.map((d) => ({ id: d.id, ...d.data() })))
    );
  }, [user]);

  const cartRef = (id) => doc(db, "users", user.uid, "cart", id);

  const addToCart = (product) =>
    setDoc(
      cartRef(product.id),
      {
        name: product.name,
        price: product.price,
        emoji: product.emoji,
        tint: product.tint,
        qty: increment(1),
      },
      { merge: true }
    );

  const setQty = (id, qty) =>
    qty <= 0 ? deleteDoc(cartRef(id)) : setDoc(cartRef(id), { qty }, { merge: true });

  const removeItem = (id) => deleteDoc(cartRef(id));

  const checkout = async (shipping) => {
    const total = items.reduce((s, i) => s + i.price * i.qty, 0);
    await addDoc(collection(db, "users", user.uid, "orders"), {
      items: items.map(({ id, name, price, qty }) => ({ id, name, price, qty })),
      total,
      shipping,
      createdAt: serverTimestamp(),
    });
    const batch = writeBatch(db);
    items.forEach((i) => batch.delete(cartRef(i.id)));
    await batch.commit();
  };

  const count = items.reduce((s, i) => s + i.qty, 0);
  const total = items.reduce((s, i) => s + i.price * i.qty, 0);

  return (
    <CartContext.Provider value={{ items, count, total, addToCart, setQty, removeItem, checkout }}>
      {children}
    </CartContext.Provider>
  );
}
