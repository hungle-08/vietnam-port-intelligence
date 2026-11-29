export type AccountUser={id:string;name:string;email:string;role:'user'|'admin'};
export type AuthState={error?:'invalid'|'unavailable'|'limited';fields?:Partial<Record<'email'|'password',string>>;values?:{email:string}};
