import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { CatalogProduct } from "@sweet-juniper/shared";
import { formatPrice } from "../components/ProductCard";
import { useCart } from "../hooks/cart-context";
import { maximumQuantity, normalizeQuantity } from "../hooks/cart-state";
import { fetchApiJson } from "../services/storefront-api";
import { StarMark } from "../components/StarMark";

interface CheckoutConfig {
  shippingAmount: number;
}

function CartQuantityInput({
  product,
  quantity,
  onCommit,
}: {
  product: CatalogProduct;
  quantity: number;
  onCommit: (productId: string, value: number) => void;
}) {
  const [value, setValue] = useState(String(quantity));

  useEffect(() => setValue(String(quantity)), [quantity]);

  return (
    <input
      type="text"
      inputMode="numeric"
      pattern="[0-9]*"
      value={value}
      aria-label={`Quantity of ${product.name}`}
      onChange={(event) => {
        const next = event.currentTarget.value;
        if (/^\d*$/.test(next)) setValue(next);
      }}
      onBlur={() => {
        const normalized = normalizeQuantity(value, maximumQuantity(product));
        setValue(String(normalized));
        onCommit(product.id, normalized);
      }}
    />
  );
}

export function CartPage() {
  const { items, subtotal, removeItem, setQuantity } = useCart();
  const [shippingAmount, setShippingAmount] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    fetchApiJson<CheckoutConfig>("/api/checkout/config")
      .then((config) => { if (active) setShippingAmount(config.shippingAmount); })
      .catch(() => { if (active) setShippingAmount(null); });
    return () => { active = false; };
  }, []);

  return (
    <main className="page-main section-wrap cart-page">
      <div className="page-intro page-intro--compact">
        <p className="eyebrow">YOUR LITTLE COLLECTION</p>
        <h1>Your bag</h1>
      </div>
      {items.length === 0 ? (
        <div className="cart-empty">
          <StarMark />
          <h2>Your bag is waiting for something lovely.</h2>
          <p>Take a look around the studio and find a piece to make your own.</p>
          <Link className="button button--primary" to="/catalog">Explore the collection</Link>
        </div>
      ) : (
        <div className="cart-layout">
          <div className="cart-items">
            {items.map(({ product, quantity }) => {
              const image = product.media.find((item) => item.mediaType === "image");
              return (
                <article className="cart-item" key={product.id}>
                  <Link className="cart-item__image" to={`/products/${encodeURIComponent(product.slug)}`}>
                    <img src={image?.url || "/images/intro/chair-quilt.jpg"} alt={image?.altText || product.name} />
                  </Link>
                  <div className="cart-item__details">
                    <h2><Link to={`/products/${encodeURIComponent(product.slug)}`}>{product.name}</Link></h2>
                    <button className="text-link" onClick={() => removeItem(product.id)} type="button">Remove</button>
                  </div>
                  <div className="cart-item__unit-price">
                    <span>{formatPrice(product.price)} <span>each</span></span>
                  </div>
                  <label className="cart-item__quantity">
                    <span>Quantity</span>
                    <CartQuantityInput
                      onCommit={setQuantity}
                      product={product}
                      quantity={quantity}
                    />
                  </label>
                  <div className="cart-item__line-total">
                    <strong>{formatPrice(product.price * quantity)}</strong>
                  </div>
                </article>
              );
            })}
          </div>
          <aside className="cart-summary">
            <h2>Order summary</h2>
            <div><span>Subtotal</span><strong>{formatPrice(subtotal)}</strong></div>
            <div><span>Shipping</span><strong>{shippingAmount === null ? "Confirmed at checkout" : formatPrice(shippingAmount)}</strong></div>
            {shippingAmount !== null && <div><span>Estimated total</span><strong>{formatPrice(subtotal + shippingAmount)}</strong></div>}
            <p>Shipping is a flat rate per order. Packages are shipping via USPS and estimated to arrive within 2-5 business days. International shipping is not available.</p>
            <Link className="button button--primary" to="/checkout">Continue to checkout</Link>
            <Link className="text-link" to="/catalog">Continue exploring</Link>
          </aside>
        </div>
      )}
    </main>
  );
}
