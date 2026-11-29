import {UserRound} from 'lucide-react';
import type {AccountUser} from '@/lib/auth/types';
import './user-identity.css';

export function UserIdentity({user}:{user:Pick<AccountUser,'name'|'email'|'role'>}){
 return (
  <div className="user-identity" data-role={user.role} title={`${user.name} (${user.email})`}>
   <span className="user-identity-avatar" aria-hidden="true">
    <UserRound size={16}/>
   </span>
   <span className="user-identity-text">
    <strong className="user-identity-name">{user.name}</strong>
    <span className="user-identity-email">{user.email}</span>
   </span>
  </div>
 );
}
