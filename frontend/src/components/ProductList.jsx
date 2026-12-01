import ProductCard from './ProductCard.jsx'
import './ProductList.css'

export default function ProductList({ products }) {
  return (
    <ul className="product-list">
      {products.map(product => (
        <li key={product._id}>
          <ProductCard product={product} />
        </li>
      ))}
    </ul>
  )
}