-- 1. CLEAR EXISTING DATA BEFORE SEEDING
DELETE FROM deliveries;
DELETE FROM payments;
DELETE FROM settings;
DELETE FROM booking_items;
DELETE FROM bookings;
DELETE FROM party_package_items;
DELETE FROM party_packages;
DELETE FROM menu_items;
DELETE FROM categories;
DELETE FROM space_types;

-- 2. SALE I PRZESTRZENIE RESTAURACJI (SPACE_TYPES) - Waluta: PLN
INSERT INTO space_types (
    id, code, name, description, image_url,
    total_quantity, min_capacity, max_capacity, surcharge_fee,
    sort_order, is_active, is_deleted
) VALUES
(1, 'STANDARD', 'Sala Główna',
 'Otwarta, nowoczesna i przytulna przestrzeń idealna na randki, spotkania we dwoje lub kameralne obiady rodzinne.',
 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4',
 25, 1, 6, 0.00, 1, 1, 0),

(2, 'VIP', 'Prywatny Apartament VIP Sakura',
 'Dźwiękoszczelny, luksusowy gabinet prywatny z dedykowaną klimatyzacją, idealny na spotkania biznesowe lub kameralne uroczystości rodzinne.',
 'https://images.unsplash.com/photo-1550966871-3ed3cdb5ed0c',
 10, 4, 18, 40.00, 2, 1, 0),

(3, 'GARDEN', 'Ogród Zen pod Gwiazdami',
 'Przestronny ogród na świeżym powietrzu otoczony bujną zielenią i stawami z karpiami koi, idealny na wieczorne urodziny i spotkania.',
 'https://images.unsplash.com/photo-1543007630-9710e4a00a20',
 3, 10, 45, 0.00, 3, 1, 0),

(4, 'BANQUET', 'Królewska Sala Bankietowa',
 'Przestronna, reprezentacyjna sala bankietowa wyposażona w scenę oraz profesjonalny system nagłośnienia i oświetlenia.',
 'https://images.unsplash.com/photo-1519671482749-fd09be7ccebf',
 2, 20, 100, 100.00, 4, 1, 0);

-- 3. KATEGORIE MENU (CATEGORIES)
INSERT INTO categories (id, name, slug, description, sort_order, is_active) VALUES
(1, 'Świeże Sashimi', 'swieze-sashimi', 'Codziennie sprowadzane drogą lotniczą owoce morza klasy premium, delikatnie krojone i serwowane ze świeżo tartym wasabi.', 1, 1),
(2, 'Hotpot i Dania Gorące', 'hotpot-i-dania-gorace', 'Tradycyjne, długo gotowane ziołowe buliony podawane z wołowiną Wagyu A5 oraz świeżymi owocami morza.', 2, 1),
(3, 'Sushi i Rolki Maki', 'sushi-i-rolki-maki', 'Autentyczny, starannie doprawiony ryż do sushi przygotowywany ręcznie z najwyższej jakości kawałkami ryb.', 3, 1),
(4, 'Napoje i Desery', 'napoje-i-desery', 'Renomowane japońskie sake, orzeźwiające herbaty owocowe oraz schłodzone desery z matchy Uji z Kioto.', 4, 1);

-- 4. POZYCJE MENU (MENU_ITEMS) - Ceny w PLN
INSERT INTO menu_items (id, category_id, name, slug, description, image_url, original_price, discount_price, discount_percent, is_best_seller, is_on_promo, is_new, attributes, is_available, sort_order) VALUES
(1, 1, 'Cesarska Łódź Sashimi (5 rodzajów)', 'cesarska-lodz-sashimi-5-rodzajow',
 'Zawiera łososia norweskiego, tuńczyka Akami, małże Hokkigai, ośmiornicę Tako oraz delikatny brzuszek z łososia.',
 'https://images.unsplash.com/photo-1534482421-64566f976cfa', 145.00, 123.00, 15, 1, 1, 0,
 json_object('origin', 'Norwegia i Japonia', 'unit', 'Duża łódź', 'serving', '3-4 osoby', 'raw', 1), 1, 1),

(2, 1, 'Świeże Sashimi z Łososia Norweskiego (10 plastrów)', 'swieze-sashimi-z-lososia-norweskiego-10-plastrow',
 'Grube, maślane plastry świeżego łososia norweskiego zachowujące jego naturalną, subtelną słodycz.',
 'https://images.unsplash.com/photo-1579871494447-9811cf80d66c', 55.00, NULL, NULL, 1, 0, 0,
 json_object('origin', 'Norwegia', 'unit', 'Talerz 10 plastrów', 'serving', '1-2 osoby', 'raw', 1), 1, 2),

(3, 1, 'Sashimi z Przegrzebków Hotate z Hokkaido', 'sashimi-z-przegrzebkow-hotate-z-hokkaido',
 'Soczyste przegrzebki z Hokkaido o naturalnie słodkiej, kremowej konsystencji rozpływającej się w ustach.',
 'https://images.unsplash.com/photo-1617196034796-73dfa7b1fd56', 68.00, 61.00, 10, 0, 1, 1,
 json_object('origin', 'Hokkaido, Japonia', 'unit', 'Porcja 6 sztuk', 'serving', '1-2 osoby', 'raw', 1), 1, 3),

(4, 2, 'Hotpot z Wołowiną Wagyu A5 i Grzybami Matsutake', 'hotpot-z-wolowina-wagyu-a5-i-grzybami-matsutake',
 'Klarowny, aromatyczny bulion Dashi podawany z marmurkową wołowiną Wagyu A5 oraz wykwintnymi grzybami Matsutake.',
 'https://images.unsplash.com/photo-1547592180-85f173990554', 240.00, 192.00, 20, 1, 1, 0,
 json_object('serving', '3-4 osoby', 'spicy_level', 0, 'beef_grade', 'Wagyu A5', 'unit', 'Kociołek Hotpot'), 1, 1),

(5, 2, 'Pikantny Hotpot Miso z Owocami Morza', 'pikantny-hotpot-miso-z-owocami-morza',
 'Rozgrzewający, lekko pikantny bulion z czerwonego miso serwowany z krewetkami tygrysimi, kalmarami i świeżymi małżami.',
 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624', 115.00, NULL, NULL, 0, 0, 0,
 json_object('serving', '2-3 osoby', 'spicy_level', 2, 'unit', 'Kociołek Hotpot'), 1, 2),

(6, 2, 'Wołowina Teriyaki na Gorącym Kamieniu Wulkanicznym', 'wolowina-teriyaki-na-goracym-kamieniu-wulkanicznym',
 'Rostbef Black Angus obsmażany na kamieniu wulkanicznym o temperaturze 300°C z aromatycznym masłem czosnkowym i glazurą Teriyaki.',
 'https://images.unsplash.com/photo-1544025162-d76694265947', 92.00, NULL, NULL, 1, 0, 0,
 json_object('serving', '2 osoby', 'weight', '250g', 'unit', 'Porcja na gorącym kamieniu'), 1, 3),

(7, 3, 'Smocza Rolka z Awokado (Dragon Roll)', 'smocza-rolka-z-awokado-dragon-roll',
 'Chrupiący grillowany węgorz Unagi owinięty kremowymi plastrami awokado z dodatkiem pomarańczowej ikry Ebiko.',
 'https://images.unsplash.com/photo-1611143669185-af224c5e3252', 45.00, 36.00, 20, 1, 1, 0,
 json_object('pieces', 8, 'unit', 'Rolka 8 sztuk'), 1, 1),

(8, 3, 'Łódź Sushi z Opalanym Łososiem i Serkiem', 'lodz-sushi-z-opalanym-lososiem-i-serkiem',
 'Nigiri z opalanym łososiem zwieńczone aksamitnym majonezem serowym i autorską słodką glazurą unagi.',
 'https://images.unsplash.com/photo-1579584425555-c3ce17fd4351', 62.00, NULL, NULL, 0, 0, 1,
 json_object('pieces', 10, 'unit', 'Łódź 10 sztuk'), 1, 2),

(9, 4, 'Sake Gekkeikan ze Złotymi Płatkami 720ml', 'sake-gekkeikan-ze-zlotymi-platkami-720ml',
 'Renomowane tradycyjne sake z Kioto wzbogacone delikatnymi, jadalnymi płatkami czystego złota.',
 'https://images.unsplash.com/photo-1510812431401-41d2bd2722f3', 170.00, 144.00, 15, 1, 1, 0,
 json_object('alcohol', '15%', 'volume', '720ml', 'origin', 'Kioto, Japonia'), 1, 1),

(10, 4, 'Tropikalna Herbata Owocowa z Nasionami Chia', 'tropikalna-herbata-owocowa-z-nasionami-chia',
 'Orzeźwiająca organiczna herbata Oolong z pomarańczą, truskawką, marakują oraz nasionami chia.',
 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd', 16.00, NULL, NULL, 0, 0, 0,
 json_object('unit', 'Szklanka'), 1, 2),

(11, 4, 'Lody Premium Uji Matcha z Mochi', 'lody-premium-uji-matcha-z-mochi',
 'Aksamitne lody z zielonej herbaty Uji z Kioto podawane z miękkimi ryżowymi ciasteczkami Mochi z czerwoną fasolą.',
 'https://images.unsplash.com/photo-1563805042-7684c019e1cb', 22.00, NULL, NULL, 1, 0, 0,
 json_object('origin', 'Matcha Uji, Kioto', 'unit', 'Pucharek'), 1, 3);

-- 5. PAKIETY IMPREZOWE I POZYCJE (PARTY_PACKAGES & PARTY_PACKAGE_ITEMS) - Ceny w PLN
INSERT INTO party_packages (id, name, slug, description, image_url, price, price_unit, min_guests, perks, is_active) VALUES
(1, 'Rodzinna Uczta Okolicznościowa', 'rodzinna-uczta-okolicznosciowa',
 'Idealny zestaw na spotkania rodzinne i przyjęcia urodzinowe dla 6 do 10 osób — od przystawek po popisowy hotpot.',
 'https://images.unsplash.com/photo-1528605248644-14dd04022da1', 680.00, 'TABLE', 6,
 'Bezpłatny mini tort urodzinowy, standardowa dekoracja balonowa oraz drukowane winietki na stół.', 1),

(2, 'Zestaw Biznesowy i VIP', 'zestaw-biznesowy-i-vip',
 'Wyjątkowe doświadczenie kulinarne z wołowiną Wagyu A5, sake ze złotymi płatkami oraz przywilejami prywatnego apartamentu VIP.',
 'https://images.unsplash.com/photo-1519671482749-fd09be7ccebf', 165.00, 'PERSON', 10,
 'Bezpłatna butelka sake ze złotymi płatkami na każde 6 osób, 100% zniesienia opłaty za salę VIP oraz 10% rabatu na dodatkowe napoje.', 1);

INSERT INTO party_package_items (party_package_id, menu_item_id, quantity) VALUES
(1, 1, 1),
(1, 7, 2),
(1, 4, 1),
(1, 10, 6),
(1, 11, 6);

INSERT INTO party_package_items (party_package_id, menu_item_id, quantity) VALUES
(2, 1, 1),
(2, 3, 2),
(2, 6, 2),
(2, 4, 1),
(2, 9, 1);

-- 6. USTAWIENIA SYSTEMOWE (SETTINGS) - Informacje o restauracji i lokalizacja GPS (Warszawa, Polska - PLN)
INSERT INTO settings (key, value, type, description) VALUES
('restaurant_name', 'Restauracja Ordeno Fine Dining', 'RESTAURANT_INFO', 'Nazwa marki restauracji'),
('restaurant_hotline', '+48 22 901 8837', 'RESTAURANT_INFO', 'Infolinia obsługi klienta i rezerwacji'),
('restaurant_email', 'concierge@ordeno.pl', 'RESTAURANT_INFO', 'Adres e-mail obsługi gości'),
('restaurant_address', 'ul. Złota 44, 00-120 Warszawa, Polska', 'RESTAURANT_INFO', 'Adres głównej siedziby restauracji'),
('opening_hours', '10:00 – 22:30 codziennie', 'RESTAURANT_INFO', 'Codzienne godziny otwarcia'),
('location', '{"lat": 52.231838, "lng": 21.002531}', 'RESTAURANT_INFO', 'Współrzędne GPS restauracji (lat, lng)');
