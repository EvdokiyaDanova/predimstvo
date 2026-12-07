/* Връзка със Supabase (проект predimstvo, ЕС).
 * Ключът е "publishable" – той е предвиден да стои в браузъра; защитата на
 * данните е в правилата (RLS) в supabase/schema.sql.
 * НИКОГА не слагай тук секретния ключ ("secret" / "service_role"). */
window.PR_CONFIG = {
  url: 'https://uilddazakdicoplpsnzs.supabase.co',
  anonKey: 'sb_publishable_s2eIh2o2G4Erj6h4bRvlGw_XwnK48zN'
};
