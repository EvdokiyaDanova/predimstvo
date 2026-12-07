/* Връзка със Supabase. Попълва се от администратора (виж supabase/README.md).
 * anonKey е публичният ключ ("anon public") – той е предвиден да стои в браузъра;
 * защитата на данните е в правилата (RLS) в supabase/schema.sql.
 * НИКОГА не слагай тук ключа "service_role". Празни стойности = само локален режим. */
window.PR_CONFIG = { url: '', anonKey: '' };
