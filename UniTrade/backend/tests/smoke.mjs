// Run ONLY against a disposable test database. This script creates test users and data.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
if(process.env.RUN_MARKET_SMOKE!=='1') throw new Error('Set RUN_MARKET_SMOKE=1 only when the server uses a disposable test database.');
const base=process.env.SMOKE_URL||'http://localhost:5000';
const tag=randomUUID().slice(0,8);
const password='UniTrade Smoke Password 2026!';
async function call(path,{method='GET',body,cookie,expected=200}={}){
 const r=await fetch(base+'/api'+path,{method,headers:{...(body!==undefined?{'Content-Type':'application/json'}:{}),...(cookie?{Cookie:cookie}:{})},body:body===undefined?undefined:JSON.stringify(body)});
 const data=await r.json();assert.equal(r.status,expected,`${method} ${path}: ${JSON.stringify(data)}`);return {data,cookie:r.headers.get('set-cookie')?.split(';')[0]};
}
async function account(role){const username=`smoke_${role}_${tag}`;const email=`${username}@example.com`;await call('/auth/register',{method:'POST',expected:201,body:{firstName:'Smoke',lastName:role,username,email,birthDate:'2004-01-01',password,university:'Cairo University',major:'Computer Science',gender:'Male'}});return (await call('/auth/login',{method:'POST',body:{email,password}})).cookie;}
const seller=await account('seller'),buyer=await account('buyer');
const categories=await call('/categories');assert.ok(categories.data.categories.some(c=>c.slug==='books'));
const bytes=await readFile(new URL('../../frontend/public/walnut-books.webp',import.meta.url));const img=`data:image/webp;base64,${bytes.toString('base64')}`;
const created=await call('/products',{method:'POST',cookie:seller,expected:201,body:{title:`Smoke textbook ${tag}`,description:'Test listing',price:100,amount:2,category:'books',condition:'used',images:[img,img]}});
const p=created.data.product;const pid=p._id;assert.equal(p.images.length,2);const image=await fetch(base+p.images[0]);assert.equal(image.status,200);assert.match(image.headers.get('content-type'),/image\/webp/);
await call(`/products/${pid}`,{method:'PATCH',cookie:buyer,body:{price:1},expected:403});
await call('/cart/items',{method:'POST',cookie:seller,body:{productId:pid,quantity:1},expected:400});
await call(`/products/${pid}/ratings`,{method:'POST',cookie:buyer,body:{rating:5},expected:403});
await call('/cart/items',{method:'POST',cookie:buyer,body:{productId:pid,quantity:3},expected:409});
await call(`/favorites/${pid}`,{method:'POST',cookie:buyer});assert.equal((await call('/favorites',{cookie:buyer})).data.products.length,1);
await call('/cart/items',{method:'POST',cookie:buyer,body:{productId:pid,quantity:1}});
await call(`/cart/items/${pid}`,{method:'PATCH',cookie:buyer,body:{quantity:2}});
const order=(await call('/purchases/checkout',{method:'POST',cookie:buyer,expected:201})).data.requests[0];assert.equal(order.total,200);
await call(`/purchases/${order._id}/status`,{method:'PATCH',cookie:buyer,body:{status:'accepted'},expected:409});
await call(`/purchases/${order._id}/status`,{method:'PATCH',cookie:seller,body:{status:'accepted'}});
assert.equal((await call(`/products/${pid}`)).data.product.amount,0);
await call(`/products/${pid}`,{method:'PATCH',cookie:seller,body:{price:200}});
assert.equal((await call('/purchases/my',{cookie:buyer})).data.requests[0].total,200);
await call(`/purchases/${order._id}/status`,{method:'PATCH',cookie:buyer,body:{status:'completed'}});
await call(`/products/${pid}/ratings`,{method:'POST',cookie:buyer,body:{rating:5,comment:'Good'},expected:201});
await call(`/products/${pid}/ratings`,{method:'POST',cookie:buyer,body:{rating:5},expected:409});
const updated=await call(`/products/${pid}/ratings`,{method:'PATCH',cookie:buyer,body:{rating:3}});assert.equal(updated.data.averageRating,3);
const removed=await call(`/products/${pid}/ratings`,{method:'DELETE',cookie:buyer});assert.equal(removed.data.ratingsCount,0);
const sellerId=p.seller;await call(`/sellers/${sellerId}/ratings`,{method:'POST',cookie:buyer,expected:201,body:{rating:4}});
assert.equal((await call(`/sellers/${sellerId}`)).data.averageRating,4);
await call(`/products/${pid}/reports`,{method:'POST',cookie:buyer,expected:201,body:{reason:'Smoke report'}});
await call('/moderation/reports',{cookie:buyer,expected:403});
await call(`/products/${pid}`,{method:'DELETE',cookie:seller});await call(`/products/${pid}`,{expected:404});
assert.equal((await call('/purchases/my',{cookie:buyer})).data.requests[0].total,200);
console.log('Marketplace smoke scenario passed. Test accounts and records remain in the test database.');
