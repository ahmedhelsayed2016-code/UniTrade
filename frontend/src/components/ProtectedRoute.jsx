import {Navigate} from 'react-router-dom'
import {useAuth} from '../context/AuthContext'
export default function ProtectedRoute({children,moderator=false}) {
  const {user}=useAuth()
  if(!user)return <Navigate to="/login" replace/>
  if(moderator&&user.role!=='moderator')return <Navigate to="/" replace/>
  return children
}
