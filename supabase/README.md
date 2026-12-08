# Включване на профилите (Supabase)

Еднократна настройка, около 10 минути. Прави я администраторът.

1. Отвори https://supabase.com → **Start your project** → влез с GitHub.
2. **New project**: име `predimstvo`, регион **Frankfurt (eu-central-1)**,
   измисли парола за базата (пази я за себе си, не ни трябва в кода).
3. Когато проектът е готов: **SQL Editor → New query** → постави целия
   `supabase/schema.sql` → **Run**. Трябва да пише „Success“.
4. **Authentication → URL Configuration**:
   - Site URL: `https://evdokiyadanova.github.io/predimstvo/`
   - Redirect URLs: добави същия адрес.
5. **Project Settings → API** (или „Data API“): копирай
   - **Project URL** (напр. `https://abcd1234.supabase.co`)
   - ключа **anon public** (дълъг низ, започва с `eyJ`).
   Тези два реда се слагат в `config.js`. Ключа **service_role НЕ** го давай никъде.
6. Отвори сайта → **👤 Вход → Нов профил** и си направи профил.
7. Направи себе си администратор: **SQL Editor** →
   ```sql
   update public.profiles set role = 'admin'
   where id = (select id from auth.users where email = 'ТВОЯТ@ИМЕЙЛ');
   ```
8. Учителката си прави профил от сайта. После ти: **👤 → Роли на
   потребителите** → до името ѝ избираш „Учител“.

## Обновяване (сигнали за грешки)
Ако базата е правена преди сигналите: **SQL Editor → New query** → постави
отново целия `supabase/schema.sql` → **Run**. Файлът е безопасен за повторно пускане.

## Служебни профили (учител, администратор) без имейл
Влизат от **👤 Вход → 🔑 Вход за учител / администратор** с потребителско име и парола.
Създаваш ги ти в Supabase (паролите не стоят в кода, никой друг не ги вижда):
1. **Authentication → Users → Add user → Create new user**
   - Email: `admin@staff.predimstvo.app` (за учителката: `instruktor@staff.predimstvo.app`).
     Частта преди `@` е потребителското име за вход.
   - Password: измисли силна парола.
   - Отметни **Auto Confirm User**.
2. **SQL Editor** → дай роли и имена:
   ```sql
   update public.profiles p set role = 'admin', display_name = 'Администратор'
     from auth.users u where u.id = p.id and u.email = 'admin@staff.predimstvo.app';
   update public.profiles p set role = 'teacher', display_name = 'Учител'
     from auth.users u where u.id = p.id and u.email = 'instruktor@staff.predimstvo.app';
   ```
Парола се сменя само от администратора: Authentication → Users → потребителя → Reset/Update password.
В профила всеки може да остави имейл за статистики и новини. Самото изпращане на имейли
още не е пуснато; засега се пазят само имейлът и желанието.

## Какво може всяка роля
| | Курсист | Учител | Администратор |
|---|---|---|---|
| Профил, прогрес на всяко устройство | ✓ | ✓ | ✓ |
| Сигнал за грешка (⚑) с обяснение | | ✓ | ✓ |
| Известия за сигналите, отбелязване „оправено“ | | ✓ | ✓ |
| Напредък на курсистите (времена, кръстовища, тестове) | | ✓ | ✓ |
| Корекция на ключ на схема / верен отговор на въпрос | | ✓ | ✓ |
| Смяна на роли | | | ✓ |

Корекциите не се изтриват: всяка се записва с автора, датата и причината.
„Върни оригинала“ добавя нов запис, затова историята се пази.
Сигурността е в правилата (RLS) в базата: курсист не може да пише корекции
или да вижда чужд прогрес, дори да промени кода в браузъра си.
