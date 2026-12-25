-- Crea las 9 cuentas de HELVETICA con contraseña temporal y marca "debe cambiarla al entrar".
-- Contraseña temporal: helvetica2026  (cámbiala aquí si prefieres otra, mínimo 8 caracteres)
do $$
declare n text; uid uuid;
begin
  foreach n in array array['sara','andrea','angie','aaron','angeles','ricely','nirvana','sami','isa'] loop
    uid := gen_random_uuid();
    insert into auth.users (instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,confirmation_token,recovery_token,email_change,email_change_token_new,email_change_token_current,phone_change,phone_change_token,reauthentication_token)
    values ('00000000-0000-0000-0000-000000000000',uid,'authenticated','authenticated',n||'@helvetica.local',crypt('helvetica2026',gen_salt('bf')),now(),'{"provider":"email","providers":["email"]}','{"must_change_password":true}',now(),now(),'','','','','','','','');
    insert into auth.identities (id,user_id,provider_id,identity_data,provider,last_sign_in_at,created_at,updated_at)
    values (gen_random_uuid(),uid,uid::text,jsonb_build_object('sub',uid::text,'email',n||'@helvetica.local','email_verified',true),'email',now(),now(),now());
  end loop;
  insert into public.user_roles(user_id,role) select id,'moderator' from public.profiles where username='aaron';
end $$;
select username from public.profiles order by username;
