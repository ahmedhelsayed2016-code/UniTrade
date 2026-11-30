import {useState} from 'react'
import {useNavigate} from 'react-router-dom'
export default function SearchBar(){const [query,setQuery]=useState('');const navigate=useNavigate();return <form className="shop-search" onSubmit={e=>{e.preventDefault();navigate('/search?'+new URLSearchParams({search:query}))}}><label htmlFor="shop-home-search">Search marketplace</label><input id="shop-home-search" type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search campus essentials"/><button className="shop-btn">Search</button></form>}
