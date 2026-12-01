import {Link,NavLink} from 'react-router-dom'
import Brand from './Brand'
import {useAuth} from '../context/AuthContext'
export default function Navbar(){
  const {user,onLogout}=useAuth()
  return <header className="shop-header"><nav className="shop-nav" aria-label="Marketplace"><Brand/><div className="shop-links"><NavLink to="/search">Browse</NavLink>{user?<><NavLink to="/products/new">Sell</NavLink><NavLink to="/my-products">My listings</NavLink><NavLink to="/favorites">Favorites</NavLink><NavLink to="/cart">Cart</NavLink><NavLink to="/my-requests">Purchases</NavLink><NavLink to="/seller-requests">Sales</NavLink>{user.role==='moderator'&&<NavLink to="/moderation">Moderation</NavLink>}<NavLink to="/profile">Profile</NavLink><button onClick={onLogout}>Log out</button></>:<><Link to="/login">Log in</Link><Link to="/register">Register</Link></>}</div></nav></header>
}
