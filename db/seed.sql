-- High-Voltage Curated Trivia 9JA Question Bank v2 (115 punchy questions: Levels 1-10 + Community Blitz)
-- Safe to run repeatedly thanks to ON CONFLICT DO NOTHING on idx_questions_unique_prompt.

INSERT INTO questions (language, mode, level, category, prompt, options, correct_answer, clue, explanation)
VALUES
-- ==================== LEVEL 1: STREET IQ & VIRAL NAIJA ====================
('en','solo',1,'Afrobeats','Which Afrobeats track became the first African song to cross 1 billion streams on Spotify?',
 '["Essence","Calm Down","Last Last","Unavailable"]'::jsonb,'Calm Down',
 'Rema linked up with Selena Gomez for the monster remix.',
 'Rema & Selena Gomez''s "Calm Down" smashed past 1 billion Spotify streams in 2023.'),

('en','solo',1,'Street Food','What iconic Lagos late-night snack is sliced beef dusted in spicy yaji peanut spice?',
 '["Kilishi","Suya","Asun","Boli"]'::jsonb,'Suya',
 'Wrapped in old newspaper with raw onions and cabbage.',
 'Suya is Nigeria''s undisputed midnight MVP—grilled over charcoal with fiery yaji.'),

('en','solo',1,'Slang','In Naija slang, what does it mean when someone tells you "No gree for anybody"?',
 '["Refuse to be intimidated","Stop lending money","Leave the party early","Drive slowly"]'::jsonb,'Refuse to be intimidated',
 'Became Nigeria''s viral New Year anthem in 2024.',
 '"No gree for anybody" became the ultimate Nigerian rallying cry for standing your ground.'),

('en','solo',1,'Culture','What nickname do Nigerians give the chaotic, party-packed holiday season in Lagos?',
 '["Lagos Carnival","Detty December","Jollof Fest","Eko Rush"]'::jsonb,'Detty December',
 'Flights double in price and every IJGB touches down.',
 'Detty December turns Lagos into a nonstop 3-week festival of concerts, beaches, and owambes.'),

('en','solo',1,'Pop Culture','Which Nigerian city is famous for yellow-and-black commercial buses called Danfo?',
 '["Abuja","Lagos","Ibadan","Port Harcourt"]'::jsonb,'Lagos',
 'Their conductors hang off the sliding door shouting bus stops.',
 'Yellow Danfos are the heartbeat (and adrenaline test) of Lagos roads.'),

('en','solo',1,'Food Wars','Which country is Nigeria''s fiercest lifelong rival in the online Jollof Rice Wars?',
 '["Kenya","Ghana","South Africa","Senegal"]'::jsonb,'Ghana',
 'Wait till someone mentions smoky party jollof on X.',
 'Nigeria vs Ghana Jollof debates can shut down an entire timeline in 30 seconds.'),

('en','solo',1,'Music','Which Nigerian superstar is nicknamed "Big Wiz" and dropped the classic album "Made in Lagos"?',
 '["Davido","Wizkid","Burna Boy","Olamide"]'::jsonb,'Wizkid',
 'His fanbase is called Wizkid FC.',
 'Wizkid''s "Made in Lagos" pushed Afrobeats straight onto global charts.'),

('en','solo',1,'Food','At a Nigerian owambe party, what bite-sized starter tray vanishes before the main food arrives?',
 '["Small Chops","Boli & Fish","Pepper Soup","Akara Box"]'::jsonb,'Small Chops',
 'Puff-puff, samosa, spring rolls, and spicy gizzard.',
 'If you sit near the kitchen at an owambe, you secure double small chops.'),

('en','solo',1,'Slang','If a Nigerian says "I dey come" while walking AWAY from you, what do they actually mean?',
 '["They are returning shortly","They are already here","They forgot their keys","They are leaving forever"]'::jsonb,'They are returning shortly',
 'Classic Nigerian English time-warp logic.',
 '"I dey come" means "I''ll be right back"—even as the person walks out the door.'),

('en','solo',1,'Everyday','What famous 4-letter acronym do Nigerians still shout the instant the power comes back on?',
 '["PHCN","NEPA","EKDC","GENX"]'::jsonb,'NEPA',
 'Even though the agency was renamed decades ago.',
 'Up NEPA! The company changed names twice, but the cheer is eternal.'),

-- ==================== LEVEL 2: FOOTBALL FEVER ====================
('en','solo',2,'Football','Which Super Eagles magician was "so good they named him twice"?',
 '["Kanu Nwankwo","Jay-Jay Okocha","Rashidi Yekini","Mikel Obi"]'::jsonb,'Jay-Jay Okocha',
 'Bolton Wanderers fans worshipped his rainbow flicks.',
 'Augustine "Jay-Jay" Okocha dazzled the Premier League and World Cup with pure street skill.'),

('en','solo',2,'Football','Which Nigerian striker won the 2023 African Footballer of the Year after firing Napoli to the Serie A title?',
 '["Victor Boniface","Victor Osimhen","Ademola Lookman","Kelechi Iheanacho"]'::jsonb,'Victor Osimhen',
 'Famous for his protective black face mask.',
 'Victor Osimhen ended Napoli''s 33-year Scudetto wait and claimed Africa''s top crown.'),

('en','solo',2,'Football','In which historic year did Nigeria''s Dream Team shock Brazil and Argentina to win Olympic Football Gold?',
 '["1992","1996","2000","2004"]'::jsonb,'1996',
 'Hosted in Atlanta, USA—Kanu''s golden goal broke Brazil.',
 'Atlanta ''96 made Nigeria the first African nation ever to win Olympic football gold.'),

('en','solo',2,'Football','Which Nigerian forward scored a legendary hat-trick in the 2024 Europa League final for Atalanta?',
 '["Samuel Chukwueze","Ademola Lookman","Alex Iwobi","Taiwo Awoniyi"]'::jsonb,'Ademola Lookman',
 'Ended Bayer Leverkusen''s 51-match unbeaten streak single-handedly.',
 'Ademola Lookman dropped a 3-0 final hat-trick and went on to win African Player of the Year.'),

('en','solo',2,'Football','Whose iconic celebration saw him grab the goal net and scream after Nigeria''s first-ever World Cup goal in 1994?',
 '["Sunday Oliseh","Rashidi Yekini","Finidi George","Daniel Amokachi"]'::jsonb,'Rashidi Yekini',
 'Nigeria''s all-time top goalscorer.',
 'Rashidi Yekini''s net-shaking scream against Bulgaria is one of World Cup history''s coldest moments.'),

('en','solo',2,'Football','How many Africa Cup of Nations (AFCON) titles have the Super Eagles won?',
 '["2","3","4","5"]'::jsonb,'3',
 '1980 in Lagos, 1994 in Tunisia, and 2013 in South Africa.',
 'Three AFCON trophies—plus five heartbreaking finals!'),

('en','solo',2,'Football','Which Super Falcons striker has won African Women''s Footballer of the Year a record 6 times?',
 '["Perpetua Nkwocha","Asisat Oshoala","Rasheedat Ajibade","Desire Oparanozie"]'::jsonb,'Asisat Oshoala',
 'Nicknamed "Agba Baller" and starred for FC Barcelona Femeni.',
 'Asisat Oshoala broke records at Barcelona and stands as African women''s football royalty.'),

('en','solo',2,'Football','Which Super Eagles legend scored a thunderbolt volley from 30 yards to stun Spain at France ''98?',
 '["Taribo West","Sunday Oliseh","Mutiu Adepoju","Celestine Babayaro"]'::jsonb,'Sunday Oliseh',
 'Spain''s goalkeeper Zubizarreta didn''t even move.',
 'Sunday Oliseh''s 1998 rocket sealed a famous 3-2 upset over Spain.'),

('en','solo',2,'Football','Which Premier League giant did John Obi Mikel win the UEFA Champions League with in 2012?',
 '["Arsenal","Chelsea","Liverpool","Manchester City"]'::jsonb,'Chelsea',
 'He played 11 seasons at Stamford Bridge.',
 'Mikel Obi anchored Chelsea''s midfield to Champions League glory in Munich.'),

('en','solo',2,'Football','Which Super Eagles winger famously celebrated scoring at USA ''94 by crawling like a dog?',
 '["Emmanuel Amuneke","Finidi George","Tijani Babangida","Victor Ikpeba"]'::jsonb,'Finidi George',
 'He scored against Greece in a 2-0 victory.',
 'Finidi George''s cheeky celebration against Greece is still replayed every World Cup.'),

-- ==================== LEVEL 3: AFROBEATS & NOLLYWOOD ====================
('en','solo',3,'Music','Which Nigerian singer became the first African solo artist to headline a sold-out stadium show in the UK (London Stadium)?',
 '["Wizkid","Burna Boy","Davido","Rema"]'::jsonb,'Burna Boy',
 'The "African Giant" packed 60,000+ fans in June 2023.',
 'Burna Boy sold out London Stadium, cementing Afrobeats as stadium music worldwide.'),

('en','solo',3,'Music','Which powerhouse record label launched Rema, Ayra Starr, Crayon, and Ruger?',
 '["YBNL","Mavin Records","DMW","Starboy"]'::jsonb,'Mavin Records',
 'Founded by Don Jazzy in 2012.',
 'Don Jazzy''s Mavin Records turned into Africa''s most reliable hit-making machine.'),

('en','solo',3,'Music','Which Nigerian artist broke the internet with his rapid-fire amapiano-fuji hit "Lonely at the Top"?',
 '["Seyi Vibez","Asake","Shallipopi","Zinoleesky"]'::jsonb,'Asake',
 'Signed to Olamide''s YBNL and sold out the O2 Arena in record time.',
 'Asake''s "Work of Art" era turned choir-backed fuji-amapiano into global fire.'),

('en','solo',3,'Music','Which Nigerian singer won her first Grammy Award in 2023 via Future & Drake''s "Wait for U" before winning another solo?',
 '["Tiwa Savage","Tems","Ayra Starr","Yemi Alade"]'::jsonb,'Tems',
 'She also co-wrote Rihanna''s "Lift Me Up".',
 'Tems became the first Nigerian female artist to win a Grammy Award.'),

('en','solo',3,'Nollywood','Which Nollywood actress and director made history with "A Tribe Called Judah" crossing ₦1 billion at the Nigerian box office?',
 '["Genevieve Nnaji","Funke Akindele","Toyin Abraham","Mercy Johnson"]'::jsonb,'Funke Akindele',
 'Also famous for playing Jenifa.',
 'Funke Akindele became the first filmmaker to shatter the ₦1 billion Nollywood box-office barrier.'),

('en','solo',3,'Nollywood','Which legendary Nollywood duo (Aki & Pawpaw) became global internet meme royalty?',
 '["Chinedu Ikedieze & Osita Iheme","Nkem Owoh & Mr Ibu","Pete Edochie & Kanayo O. Kanayo","Ramsey Nouah & Jim Iyke"]'::jsonb,'Chinedu Ikedieze & Osita Iheme',
 'That viral "calculating on paper" meme comes straight from their movie.',
 'Osita Iheme (Pawpaw) and Chinedu Ikedieze (Aki) own half of Twitter''s reaction GIFs.'),

('en','solo',3,'Music','What was the name of Fela Anikulapo Kuti''s legendary Lagos nightclub and political fortress?',
 '["Lagos Lounge","The Afrika Shrine","Kalakuta Club","Eko Sound"]'::jsonb,'The Afrika Shrine',
 'Today his family runs the New Afrika Shrine in Ikeja.',
 'The Afrika Shrine was where Fela debuted Afrobeat anthems and roasted military rulers live.'),

('en','solo',3,'Music','Which Davido hit single became a global wedding anthem with its "30 Billion for the account" hook?',
 '["Fall","If","FIA","Unavailable"]'::jsonb,'If',
 'Produced by Tekno in 2017.',
 '"30 billion for the account oh!"—Davido''s "If" birthed the entire 30BG brand.'),

('en','solo',3,'Nollywood','Which 1992 Igbo-language thriller is credited with launching the modern Nollywood video film boom?',
 '["Glamour Girls","Living in Bondage","Rattlesnake","Nneka the Pretty Serpent"]'::jsonb,'Living in Bondage',
 'Kenneth Nnebue''s story of Andy Okeke sold hundreds of thousands of VHS tapes.',
 '"Living in Bondage" sparked a multi-billion-dollar film industry from scratch.'),

('en','solo',3,'Music','Which Nigerian street-hop pioneer founded YBNL Nation and discovered Fireboy DML and Asake?',
 '["Phyno","Olamide","Reminisce","CDQ"]'::jsonb,'Olamide',
 'Known as Baddo from Bariga, Lagos.',
 'Olamide has launched more A-list Afrobeats careers than almost anyone alive.'),

-- ==================== LEVEL 4: MONEY, HUSTLE & TECH ====================
('en','solo',4,'Tech','Which Nigerian fintech startup was acquired by US giant Stripe for over $200 million in 2020?',
 '["Flutterwave","Paystack","OPay","Kuda"]'::jsonb,'Paystack',
 'Co-founded by Shola Akinlade and Ezra Olubi.',
 'Paystack''s $200M+ exit put Lagos fintech permanently on Silicon Valley''s radar.'),

('en','solo',4,'Business','What is the largest single-train oil refinery in the world, located in Lekki, Lagos?',
 '["Warri Mega Plant","Dangote Refinery","Eko Energy Hub","Bonny Terminal"]'::jsonb,'Dangote Refinery',
 'Built by Africa''s richest man with a 650,000 barrel-per-day capacity.',
 'The Dangote Refinery in Ibeju-Lekki is a $20B industrial colossus.'),

('en','solo',4,'Hustle','Which chaotic Ikeja tech hub is West Africa''s largest phone and laptop market?',
 '["Alaba Market","Computer Village","Trade Fair","Idumota"]'::jsonb,'Computer Village',
 'Hold your pocket tight—if a gadget exists, they have it (or can clone it).',
 'Ikeja''s Computer Village moves millions of dollars in phones, laptops, and repairs daily.'),

('en','solo',4,'Currency','Which iconic Nigerian founding leader''s portrait appears on the front of the ₦500 banknote?',
 '["Obafemi Awolowo","Nnamdi Azikiwe","Ahmadu Bello","Tafawa Balewa"]'::jsonb,'Nnamdi Azikiwe',
 'Nigeria''s first President—affectionately known as Zik of Africa.',
 'Dr. Nnamdi Azikiwe appears on the ₦500 note, while Awolowo is on ₦100 and Ahmadu Bello is on ₦200.'),

('en','solo',4,'Tech','Which Nigerian payments unicorn is valued at over $3 billion and runs Send App & Barter?',
 '["Moniepoint","Flutterwave","PalmPay","Interswitch"]'::jsonb,'Flutterwave',
 'Its butterfly logo powers payments across 30+ African countries.',
 'Flutterwave hit a $3B valuation in 2022, becoming Africa''s highest-valued startup.'),

('en','solo',4,'Tech','Which Nigerian fintech became the backbone of street-level POS terminals across almost every corner shop?',
 '["Moniepoint","Carbon","PiggyVest","Cowrywise"]'::jsonb,'Moniepoint',
 'Its blue POS machines are literally everywhere in Nigeria.',
 'Moniepoint reached unicorn status by powering millions of Nigerian small businesses.'),

('en','solo',4,'Business','Which Nigerian banking titan founded Heirs Holdings and champions "Africapitalism"?',
 '["Femi Otedola","Tony Elumelu","Jim Ovia","Mike Adenuga"]'::jsonb,'Tony Elumelu',
 'His foundation has funded over 20,000 young African entrepreneurs.',
 'Tony Elumelu turned UBA into a pan-African giant and backs thousands of founders.'),

('en','solo',4,'Hustle','Which massive Lagos Island market is legendary for fabrics, fashion, and intense haggling?',
 '["Mile 12","Balogun Market","Ladipo Market","Oshodi Underbridge"]'::jsonb,'Balogun Market',
 'Rule #1: never accept the first price they call.',
 'Balogun Market stretches across streets of Lagos Island as West Africa''s fashion bazaar.'),

('en','solo',4,'Business','Which Nigerian telecom giant was founded by Mike Adenuga with the slogan "Rule Your World"?',
 '["MTN","Globacom (Glo)","Airtel","9mobile"]'::jsonb,'Globacom (Glo)',
 'Famous for its signature green branding and per-second billing revolution.',
 'Glo forced Nigeria''s entire telecom market onto per-second billing in 2003.'),

('en','solo',4,'Currency','Which two former CBN Governors appear side by side on the front of the ₦1,000 note?',
 '["Clement Isong & Aliyu Mai-Bornu","Sanusi & Soludo","Awolowo & Azikiwe","Balewa & Macaulay"]'::jsonb,'Clement Isong & Aliyu Mai-Bornu',
 'They were Nigeria''s first indigenous Central Bank governors.',
 'Aliyu Mai-Bornu and Clement Isong grace Nigeria''s highest-denomination banknote.'),

-- ==================== LEVEL 5: LAGOS TO ABUJA UNFILTERED ====================
('en','solo',5,'Lagos','Which 11.8 km bridge connects Lagos Mainland straight to Lagos Island across the lagoon?',
 '["Carter Bridge","Third Mainland Bridge","Eko Bridge","Lekki Link Bridge"]'::jsonb,'Third Mainland Bridge',
 'If it closes for repairs, all of Lagos feels the ripple.',
 'Third Mainland Bridge is one of Africa''s longest bridges and Lagos''s main artery.'),

('en','solo',5,'Landmarks','What iconic cable-stayed suspension bridge connects Lekki Phase 1 to Ikoyi?',
 '["Falomo Bridge","Lekki-Ikoyi Link Bridge","Oworonshoki Bridge","Victoria Span"]'::jsonb,'Lekki-Ikoyi Link Bridge',
 'Joggers, music video directors, and toll payers know it well.',
 'Opened in 2013, the Lekki-Ikoyi Link Bridge is Lagos''s most photographed skyline icon.'),

('en','solo',5,'States','Which Nigerian state proudly carries the official slogan "The Big Heart"?',
 '["Rivers","Delta","Edo","Cross River"]'::jsonb,'Delta',
 'Home to Warri, Asaba, and top-tier comedians.',
 'Delta State—"The Big Heart of the Nation"—is also Nigeria''s comedy powerhouse.'),

('en','solo',5,'Abuja','What massive granite monolith rises right behind Nigeria''s Presidential Villa in Abuja?',
 '["Zuma Rock","Aso Rock","Olumo Rock","Wase Rock"]'::jsonb,'Aso Rock',
 'Standing 400 meters tall, it gave the Presidential Villa its nickname.',
 'Aso Rock towers over Abuja''s Three Arms Zone—Aso means "victorious" in Asokoro.'),

('en','solo',5,'States','Which Nigerian city is famous for its ancient red-earth rooftops and being West Africa''s largest city by landmass?',
 '["Kano","Ibadan","Abeokuta","Enugu"]'::jsonb,'Ibadan',
 'Home to Nigeria''s first university (UI) and first TV station (WNTV).',
 'Ibadan''s sprawling brown roofs inspired J.P. Clark''s classic poem.'),

('en','solo',5,'Travel','Which Cross River resort sits high in the clouds with a cable car and cool mountain mist?',
 '["Yankari Reserve","Obudu Mountain Resort","Ikogosi Warm Springs","Erin Ijesha"]'::jsonb,'Obudu Mountain Resort',
 'Located on the Obudu Plateau near the Cameroon border.',
 'Obudu Mountain Resort feels like Europe tucked inside southeastern Nigeria.'),

('en','solo',5,'Wonder','In which Nigerian state do a HOT spring and a COLD spring flow side by side and meet without losing their temperatures?',
 '["Ondo","Ekiti","Osun","Kwara"]'::jsonb,'Ekiti',
 'Located in the quiet town of Ikogosi.',
 'Ikogosi Warm Springs in Ekiti is one of nature''s rarest geothermal wonders.'),

('en','solo',5,'States','Which Nigerian state is nicknamed "The Coal City State"?',
 '["Anambra","Enugu","Abia","Imo"]'::jsonb,'Enugu',
 'Coal was discovered on its Udi Hills in 1909.',
 'Enugu''s rich coal deposits built Eastern Nigeria''s first railway line to Port Harcourt.'),

('en','solo',5,'Lagos','Which upscale Lagos Island district is famous for Banana Island, ultra-luxury villas, and embassies?',
 '["Surulere","Ikoyi","Yaba","Festac"]'::jsonb,'Ikoyi',
 'Home to some of the priciest real estate in all of Africa.',
 'Ikoyi—and its man-made Banana Island—is Nigeria''s billionaire postcode.'),

('en','solo',5,'States','Which northern state is known as the "Home of Peace and Tourism" and sits on the Jos Plateau?',
 '["Kaduna","Plateau","Bauchi","Niger"]'::jsonb,'Plateau',
 'Its cool climate grows strawberries, apples, and Irish potatoes.',
 'Jos in Plateau State enjoys Nigeria''s coolest weather all year round.'),

-- ==================== LEVEL 6: WILD HISTORY & PLOT TWISTS ====================
('en','solo',6,'Wild History','The medieval Walls of Benin were estimated by Guinness World Records to be how long—longer than the Great Wall of China?',
 '["1,600 km","16,000 km","4,000 km","650 km"]'::jsonb,'16,000 km',
 'An intricate web of massive earthen ramparts built over centuries.',
 'The Benin Earthworks spanned ~16,000 km—the world''s largest pre-mechanical earthwork!'),

('en','solo',6,'Wild History','Which fearless 16th-century Hausa warrior queen ruled Zazzau (Zaria) and led 20,000 cavalry soldiers?',
 '["Queen Moremi","Queen Amina","Queen Idia","Nana Asma''u"]'::jsonb,'Queen Amina',
 'She built fortified mud walls known as "Ganuwar Amina" around conquered cities.',
 'Queen Amina expanded Zazzau into a dominant trans-Saharan military powerhouse.'),

('en','solo',6,'Plot Twist','Who actually coined the name "Nigeria" in an 1897 essay for The Times of London?',
 '["Lord Lugard","Flora Shaw","Herbert Macaulay","Queen Victoria"]'::jsonb,'Flora Shaw',
 'She later married Frederick Lugard—and combined "Niger" + "Area".',
 'Journalist Flora Shaw invented the name "Nigeria" before it even existed as one country.'),

('en','solo',6,'Wild History','In 1929, tens of thousands of women in Southeastern Nigeria led a massive anti-colonial uprising called what?',
 '["Lagos Market Strike","Aba Women''s War","Calabar Revolt","Enugu March"]'::jsonb,'Aba Women''s War',
 'They protested unfair British taxation and forced the colonial government to back down.',
 'The 1929 Aba Women''s War (Ogu Umunwanyi) forced major reforms across British colonial rule.'),

('en','solo',6,'Culture History','Which massive 1977 cultural festival in Lagos brought Stevie Wonder, Miriam Makeba, and 16,000 artists to Nigeria?',
 '["AfroNation 77","FESTAC ''77","Lagos Expo 77","PanAfest"]'::jsonb,'FESTAC ''77',
 'It even gave its name to Festac Town in Lagos!',
 'FESTAC ''77 was the biggest celebration of Black and African art in human history.'),

('en','solo',6,'Wild History','Which ancient Nigerian civilization created sophisticated life-size terracotta sculptures as early as 1000 BCE?',
 '["Oyo Empire","Nok Culture","Kanem-Bornu","Aro Confederacy"]'::jsonb,'Nok Culture',
 'Discovered in Kaduna State—some of sub-Saharan Africa''s oldest iron-smelters.',
 'The Nok civilization mastered iron smelting and sculptural art nearly 3,000 years ago.'),

('en','solo',6,'Plot Twist','Which Nigerian city hosted Africa''s very first television station in 1959—before several European nations?',
 '["Lagos","Ibadan","Kano","Enugu"]'::jsonb,'Ibadan',
 'Launched by Chief Obafemi Awolowo as WNTV.',
 'Western Nigeria Television (WNTV) went live in Ibadan on 31 October 1959—Africa''s first!'),

('en','solo',6,'Wild History','In 1986, who became the first African ever to win the Nobel Prize in Literature?',
 '["Chinua Achebe","Wole Soyinka","Ben Okri","Ngugi wa Thiong''o"]'::jsonb,'Wole Soyinka',
 'Famous for "Death and the King''s Horseman" and his iconic white afro.',
 'Prof. Wole Soyinka made global literary history in Stockholm in 1986.'),

('en','solo',6,'Wild History','Which legendary 16th-century Benin Queen Mother''s carved ivory pendant mask became the official emblem of FESTAC ''77?',
 '["Queen Amina","Queen Idia","Queen Kambasa","Queen Moremi"]'::jsonb,'Queen Idia',
 'She was the mother of Oba Esigie and a fierce political strategist.',
 'Queen Idia''s ivory mask is one of the most recognized artworks ever crafted in Africa.'),

('en','solo',6,'Plot Twist','Which Nigerian kingdom maintained an unbroken royal dynasty and signed diplomatic treaties with Portugal as early as 1486?',
 '["Sokoto Caliphate","Benin Kingdom","Nupe Kingdom","Tiv Confederacy"]'::jsonb,'Benin Kingdom',
 'European visitors compared Benin City''s wide street-lit avenues to Amsterdam.',
 'The Benin Kingdom sent an ambassador to Lisbon in the 1480s—centuries before colonization.'),

-- ==================== LEVEL 7: FOOD, SLANG & EVERYDAY CHAOS ====================
('en','solo',7,'Food','What dark brown Yoruba swallow is made from dried yam flour (elubo) and famously served with ewedu & gbegiri?',
 '["Fufu","Amala","Pounded Yam","Semovita"]'::jsonb,'Amala',
 'Combined with gbegiri and ewedu, the trio is called "Abula".',
 'Hot Amala + Abula + assorted buka meat is pure Ibadan & Lagos religion.'),

('en','solo',7,'Slang','What does the Pidgin phrase "Wahala be like bicycle" imply?',
 '["Trouble is easy to start riding","Bicycles are expensive","Always wear a helmet","Avoid Lagos traffic"]'::jsonb,'Trouble is easy to start riding',
 'Popularized in memes and street banter.',
 'Once you hop on wahala, it takes zero effort to keep rolling!'),

('en','solo',7,'Food','Which crunchy, caramelized peanut snack is sold in clear plastic bottles at every Nigerian traffic jam?',
 '["Chin-Chin","Kuli-Kuli","Plantain Chips","Buns"]'::jsonb,'Kuli-Kuli',
 'Originating from Northern Nigeria and pairs dangerously well with soaked garri.',
 'Kuli-Kuli + cold soaked garri + sugar + milk = peak Nigerian survival cuisine.'),

('en','solo',7,'Culture','At a Nigerian wedding, what is the matching fabric worn by the bride or groom''s crew called?',
 '["Ankara Wrap","Aso Ebi","Gele Set","Isi Agu"]'::jsonb,'Aso Ebi',
 'Literally translates to "family cloth" in Yoruba.',
 'Aso Ebi turns every Nigerian owambe into a coordinated high-fashion runway.'),

('en','solo',7,'Food','Which spicy, oily Niger Delta soup gets its rich orange flavor from boiled palm fruit extract?',
 '["Afang","Banga Soup","Oha Soup","Miyan Taushe"]'::jsonb,'Banga Soup',
 'Traditionally served with starch or pounded yam.',
 'Banga Soup (Ofe Akwu) is a rich palm-nut masterpiece loved across Delta and the East.'),

('en','solo',7,'Slang','If a Nigerian tells you "You don buy market", what just happened to you?',
 '["You landed in serious trouble","You got a great discount","You opened a shop","You won a prize"]'::jsonb,'You landed in serious trouble',
 'Usually heard right after someone provokes the wrong person.',
 '"You don buy market" means you just invited chaos onto your own head.'),

('en','solo',7,'Food','What popular street combo pairs roasted ripe plantain with grilled fish and spicy palm-oil sauce?',
 '["Boli & Fish","Akara & Pap","Yam & Egg","Moi-Moi & Eko"]'::jsonb,'Boli & Fish',
 'Port Harcourt claims absolute ownership of this delicacy.',
 'Port Harcourt Boli & Fish with peppery palm oil sauce is undefeated.'),

('en','solo',7,'Culture','In Nigerian Pidgin, what does "Sapa" refer to?',
 '["Extreme sudden broke-ness","A spicy soup","An evening breeze","A dance move"]'::jsonb,'Extreme sudden broke-ness',
 'Hits hardest around the 20th of the month.',
 'Sapa is that brutal state of financial drought—may Sapa never locate you!'),

('en','solo',7,'Food','Which steamed bean pudding wrapped in Uma leaves is a staple sidekick to Jollof Rice?',
 '["Akara","Moi-Moi","Okpa","Danwake"]'::jsonb,'Moi-Moi',
 'Often stuffed with boiled egg, corned beef, or Titus fish.',
 'No party Jollof plate is complete without a generous slice of leafy Moi-Moi.'),

('en','solo',7,'Slang','What does "Gbedu" mean when someone shouts "Drop the gbedu!" at a party?',
 '["Play the loud fire music","Bring the drinks","Turn off the lights","Cut the cake"]'::jsonb,'Play the loud fire music',
 'Originally referred to a traditional Yoruba royal drum.',
 'Gbedu means heavy, irresistible beats that force everyone onto the dance floor.'),

-- ==================== LEVEL 8: NAIJA GONE GLOBAL ====================
('en','solo',8,'Athletics','Which Nigerian hurdler shocked the world by smashing the Women''s 100m Hurdles WORLD RECORD (12.12s) in 2022?',
 '["Blessing Okagbare","Tobi Amusan","Ese Brume","Chioma Ajunwa"]'::jsonb,'Tobi Amusan',
 'She broke the world record in Oregon—then ran an even faster wind-assisted 12.06s in the final!',
 'Tobi Amusan became Nigeria''s first-ever World Athletics Champion and World Record holder.'),

('en','solo',8,'Combat Sports','Which Lagos-born fighter ruled the UFC Middleweight division as "The Last Stylebender"?',
 '["Kamaru Usman","Israel Adesanya","Francis Ngannou","Sodiq Yusuff"]'::jsonb,'Israel Adesanya',
 'Known for anime walkouts and razor-sharp kickboxing.',
 'Israel Adesanya became a two-time UFC Middleweight Champion representing Lagos to the world.'),

('en','solo',8,'Combat Sports','Which Auchi-born fighter became the first African-born UFC Champion, nicknamed "The Nigerian Nightmare"?',
 '["Israel Adesanya","Kamaru Usman","Anthony Joshua","Deontay Wilder"]'::jsonb,'Kamaru Usman',
 'He defended the UFC Welterweight belt 5 straight times.',
 'Kamaru Usman dominated UFC welterweights and held the #1 pound-for-pound ranking.'),

('en','solo',8,'NBA','Which 2x NBA MVP and NBA Champion was born in Athens to Nigerian parents from Lagos?',
 '["Joel Embiid","Giannis Antetokounmpo","Hakeem Olajuwon","Bam Adebayo"]'::jsonb,'Giannis Antetokounmpo',
 'His original Yoruba family name is Adetokunbo ("crown from overseas").',
 'Giannis Antetokounmpo proudly reps both Greece and his Nigerian roots.'),

('en','solo',8,'NBA','Which Lagos-born NBA Hall of Famer invented the unstoppable "Dream Shake" and won back-to-back titles with Houston?',
 '["Dikembe Mutombo","Hakeem Olajuwon","Manute Bol","Festus Ezeli"]'::jsonb,'Hakeem Olajuwon',
 'Drafted #1 overall in 1984—ahead of Michael Jordan!',
 'Hakeem "The Dream" Olajuwon is widely ranked among the top 10 NBA players of all time.'),

('en','solo',8,'Literature','Which Nigerian author''s TED Talk "We Should All Be Feminists" was sampled by Beyoncé on "Flawless"?',
 '["Buchi Emecheta","Chimamanda Ngozi Adichie","Lola Shoneyin","Sefi Atta"]'::jsonb,'Chimamanda Ngozi Adichie',
 'She also wrote "Half of a Yellow Sun" and "Americanah".',
 'Chimamanda Ngozi Adichie is one of the world''s most influential modern voices.'),

('en','solo',8,'Global Power','Who became the first woman and first African to lead the World Trade Organization (WTO)?',
 '["Amina Mohammed","Ngozi Okonjo-Iweala","Arunma Oteh","Dora Akunyili"]'::jsonb,'Ngozi Okonjo-Iweala',
 'Former two-time Nigerian Finance Minister, instantly recognizable in her signature headtie.',
 'Dr. Ngozi Okonjo-Iweala made global history taking the helm of the WTO in 2021.'),

('en','solo',8,'Olympics','Who jumped 7.12m at Atlanta ''96 to become Nigeria''s very first individual Olympic Gold Medalist?',
 '["Mary Onyali","Chioma Ajunwa","Falilat Ogunkoya","Glory Alozie"]'::jsonb,'Chioma Ajunwa',
 'She was a police officer who also played for the Super Falcons!',
 'Chioma Ajunwa stunned the stadium on her very first long jump attempt in 1996.'),

('en','solo',8,'Boxing','Which two-time unified World Heavyweight Boxing Champion has Nigerian parents from Sagamu, Ogun State?',
 '["Tyson Fury","Anthony Joshua","Dillian Whyte","Daniel Dubois"]'::jsonb,'Anthony Joshua',
 'He even has a tattoo of Africa with Nigeria outlined on his shoulder.',
 'Anthony Joshua carries Sagamu pride into every stadium title fight.'),

('en','solo',8,'Global Tech','Which Nigerian-born computer scientist won the Gordon Bell Prize in 1989 for parallel supercomputing?',
 '["Philip Emeagwali","Iyinoluwa Aboyeji","Mitchell Elegbe","Sim Shagaya"]'::jsonb,'Philip Emeagwali',
 'Used 65,536 processors modeled on a honeycomb to simulate oil reservoirs.',
 'Philip Emeagwali''s Connection Machine breakthrough earned the prestigious Gordon Bell Prize.'),

-- ==================== LEVEL 9: RAPID BRAIN TWISTERS ====================
('en','solo',9,'Brain Twister','You overtake the person in 2nd place during the Lagos City Marathon. What position are you in now?',
 '["1st place","2nd place","3rd place","Tied for 1st"]'::jsonb,'2nd place',
 'Don''t rush—read who you actually passed!',
 'If you pass 2nd place, you take 2nd place—1st place is still ahead of you!'),

('en','solo',9,'Brain Twister','A danfo leaves Oshodi with 14 passengers. 5 drop at Yaba, 3 enter at Ojuelegba. What is the driver''s age?',
 '["32","44","You can''t know from that!","12"]'::jsonb,'You can''t know from that!',
 'Classic speed trap—don''t get hypnotized by the math!',
 'Zero info was given about the driver''s age—speed brain traps love sneaky numbers.'),

('en','solo',9,'Myth Buster','True or False: Nigeria has MORE spoken languages than all of Europe combined.',
 '["True (520+ languages)","False (about 40)","Equal (around 100)","False (about 200)"]'::jsonb,'True (520+ languages)',
 'Nigeria is one of the top 3 most linguistically diverse countries on Earth.',
 'Nigeria packs over 520 living languages—more than double the ~230 native languages of Europe!'),

('en','solo',9,'Quick Logic','If 5 tailors sew 5 Aso Ebi outfits in 5 days, how many days does 1 tailor take to sew 1 outfit?',
 '["1 day","5 days","25 days","2 days"]'::jsonb,'5 days',
 'Each tailor is working on their own outfit in parallel.',
 'Each tailor takes 5 full days per outfit—scaling down to 1 tailor still takes 5 days!'),

('en','solo',9,'Myth Buster','Which Nigerian town has the highest documented rate of twin births in the entire world?',
 '["Ogbomoso","Igbo-Ora","Ilesa","Nsukka"]'::jsonb,'Igbo-Ora',
 'Located in Oyo State—they even throw an annual Twins Festival!',
 'Igbo-Ora is globally famous as the "Twin Capital of the World".'),

('en','solo',9,'Quick Logic','What has cities, rivers, and roads across all 36 states, yet zero people and zero traffic?',
 '["Abuja at 3am","A map of Nigeria","A drone camera","A satellite"]'::jsonb,'A map of Nigeria',
 'Look down on paper, not out the window.',
 'A map has every road in Lagos—and somehow still no go-slow!'),

('en','solo',9,'Myth Buster','Wait—which African country has the LARGEST film industry by number of movies produced every year?',
 '["Egypt","Nigeria","South Africa","Morocco"]'::jsonb,'Nigeria',
 'Nollywood pumps out roughly 2,500 films per year—#2 globally behind Bollywood!',
 'Nollywood outproduces Hollywood in sheer movie volume every single year.'),

('en','solo',9,'Quick Logic','A bat and ball cost ₦1,100 total. The bat costs ₦1,000 more than the ball. How much is the ball?',
 '["₦100","₦50","₦150","₦200"]'::jsonb,'₦50',
 'Check the math: if the ball were ₦100, the bat would be ₦1,100 (total ₦1,200)!',
 'Ball = ₦50, Bat = ₦1,050 → difference is ₦1,000 and total is ₦1,100!'),

('en','solo',9,'Myth Buster','Which Nigerian city is actually FURTHER NORTH on the map: Abuja or Ibadan?',
 '["Ibadan","Abuja","They are on the same latitude","Neither—Lagos is north of both"]'::jsonb,'Abuja',
 'Abuja sits right in the geographical dead-center of Nigeria.',
 'Abuja (9°N) sits comfortably north of Ibadan (7.3°N) right in Nigeria''s heartland.'),

('en','solo',9,'Quick Logic','You have ₦2,000. You spend half on suya, then half of what''s left on cold malt. How much remains?',
 '["₦0","₦500","₦750","₦1,000"]'::jsonb,'₦500',
 'Half of ₦2,000 is ₦1,000; half of ₦1,000 is...',
 '₦500 left—just enough for transport back home!'),

-- ==================== LEVEL 10: OGA BOSS GRANDMASTER ====================
('en','solo',10,'Grandmaster','What is the highest mountain peak in Nigeria, standing at 2,419 meters in Taraba State?',
 '["Zuma Peak","Chappal Waddi","Idanre Summit","Mambilla Crest"]'::jsonb,'Chappal Waddi',
 'Its name means "Mountain of Death" in Fulfulde.',
 'Chappal Waddi in Gashaka-Gumti National Park is Nigeria''s highest elevation at 2,419m.'),

('en','solo',10,'Grandmaster','Which Nigerian became the first Black African elected President of the International Court of Justice (ICJ) in The Hague?',
 '["Taslim Olawale Elias","Femi Falana","Bola Ajibola","Chukwudifu Oputa"]'::jsonb,'Taslim Olawale Elias',
 'Also served as Chief Justice of Nigeria and Attorney General.',
 'Judge Taslim Olawale Elias led the World Court in The Hague from 1982 to 1985.'),

('en','solo',10,'Grandmaster','Which 9th-century archaeological site in Anambra State revealed intricate leaded-bronze castings older than Benin''s?',
 '["Nok","Igbo-Ukwu","Ife","Daima"]'::jsonb,'Igbo-Ukwu',
 'Excavated by Thurstan Shaw in 1959, exposing a royal burial chamber.',
 'Igbo-Ukwu''s lost-wax bronze art proved West African metallurgy was world-class by 850 CE.'),

('en','solo',10,'Grandmaster','Which 8,000-year-old wooden boat discovered in Yobe State is the oldest known boat in Africa (and 3rd oldest on Earth)?',
 '["Badagry Vessel","Dufuna Canoe","Lokoja Raft","Borno Ark"]'::jsonb,'Dufuna Canoe',
 'Dug up accidentally by a herdsman digging a well in 1987.',
 'Radiocarbon-dated to ~6,000 BCE, the Dufuna Canoe predates the Egyptian pyramids by millennia!'),

('en','solo',10,'Grandmaster','In 1973, Nigeria switched from driving on the left to driving on the right. Which year did Nigeria also launch the Naira?',
 '["1970","1973","1975","1977"]'::jsonb,'1973',
 'Decimal currency replaced pounds, shillings, and pence on Jan 1 of that year.',
 'Nigeria decimalized to the Naira & kobo on 1 January 1973 (1 pound = 2 Naira).'),

('en','solo',10,'Grandmaster','Which Nigerian mathematician and engineer designed the first indigenous satellite NigeriaSat-1''s mission operations team?',
 '["NASRDA","NITDA","NCC","NIMC"]'::jsonb,'NASRDA',
 'Launched in September 2003, making Nigeria one of Africa''s earliest spacefaring nations.',
 'NASRDA launched NigeriaSat-1 in 2003—helping map Hurricane Katrina from orbit in 2005!'),

('en','solo',10,'Grandmaster','Which ancient Yoruba city-state is revered as the cradle of Yoruba civilization and famous for hyper-realistic bronze heads?',
 '["Oyo-Ile","Ile-Ife","Ijebu-Ode","Owo"]'::jsonb,'Ile-Ife',
 'When Europeans first saw Ife bronzes in 1910, they couldn''t believe Africans forged them.',
 'Ile-Ife''s 12th–15th century copper-alloy heads rank among the finest sculptures on Earth.'),

('en','solo',10,'Grandmaster','Which Nigerian bank was founded way back in 1894 as the Bank of British West Africa?',
 '["UBA","First Bank of Nigeria","Union Bank","Zenith Bank"]'::jsonb,'First Bank of Nigeria',
 'Its elephant logo has stood in Marina, Lagos for over 130 years.',
 'First Bank of Nigeria (1894) is Nigeria''s oldest surviving financial institution.'),

('en','solo',10,'Grandmaster','In what exact year did Nigeria''s Super Eagles achieve their highest-ever FIFA World Ranking of #5 in the world?',
 '["1994","1996","1998","2013"]'::jsonb,'1994',
 'Right after winning AFCON ''94 and thrilling the world at USA ''94.',
 'In April 1994, Nigeria climbed to FIFA #5—still the highest rank ever reached by an African team!'),

('en','solo',10,'Grandmaster','Which iconic Nigerian playwright, poet, and environmental activist was honored globally for defending Ogoni land?',
 '["Ken Saro-Wiwa","Christopher Okigbo","Fela Kuti","Gani Fawehinmi"]'::jsonb,'Ken Saro-Wiwa',
 'He also created the legendary 1980s Nigerian TV comedy "Basi and Company".',
 'Ken Saro-Wiwa won the Right Livelihood Award and Goldman Environmental Prize.'),

-- ==================== COMMUNITY BLITZ POOL (ULTRA-FAST CROWD PLEASERS) ====================
('en','community',NULL,'Music','Which Wizkid & Tems smash hit became the first Nigerian song to crack the US Billboard Hot 100 Top 10?',
 '["Ojuelegba","Essence","Ginger","Joro"]'::jsonb,'Essence',
 'Dubbed the undisputed "Song of the Summer" in 2021.',
 '"Essence" peaked at #9 on the Billboard Hot 100 and went multi-platinum in the US.'),

('en','community',NULL,'Football','Which Nigerian goalkeeper famously wore baggy tracksuit bottoms and won AFCON 2013?',
 '["Peter Rufai","Vincent Enyeama","Carl Ikeme","Stanley Nwabali"]'::jsonb,'Vincent Enyeama',
 'He went 1,062 straight minutes without conceding in France''s Ligue 1!',
 'Vincent Enyeama captained the Super Eagles and once blanked Lionel Messi repeatedly.'),

('en','community',NULL,'Culture','What color is the fierce eagle perched right on top of Nigeria''s Coat of Arms?',
 '["Red","Gold","Green","White"]'::jsonb,'Red',
 'Most people guess green or gold—it''s bold crimson for strength!',
 'The eagle atop Nigeria''s Coat of Arms is RED, symbolizing pure strength.'),

('en','community',NULL,'Food','Which crunchy fried dough balls are the undisputed star of every Nigerian Small Chops pack?',
 '["Buns","Puff-Puff","Donuts","Meat Pie"]'::jsonb,'Puff-Puff',
 'Soft, golden, slightly sweet, and impossible to eat just one.',
 'Puff-puff is the crown jewel of every Nigerian party tray.'),

('en','community',NULL,'Lagos','What is the name of Nigeria''s busiest international airport in Ikeja, Lagos?',
 '["Nnamdi Azikiwe Airport","Murtala Muhammed Airport","Mallam Aminu Kano Airport","Port Harcourt International"]'::jsonb,'Murtala Muhammed Airport',
 'Airport code: LOS—gateway to Detty December.',
 'Murtala Muhammed International Airport (LOS) handles millions of global arrivals every year.'),

('en','community',NULL,'Tech','Which Lagos neighborhood earned the nickname "Yabacon Valley" for birthing Nigeria''s tech startups?',
 '["Surulere","Yaba","Gbagada","Apapa"]'::jsonb,'Yaba',
 'Home to CcHUB, UNILAG, and early Andela/Paystack offices.',
 'Yaba sparked Africa''s biggest startup ecosystem boom in the 2010s.'),

('en','community',NULL,'Afrobeats','Which Nigerian star dropped the viral global earworm "Rush" and is known as the "Sabi Girl"?',
 '["Tems","Ayra Starr","Qing Madi","Tiwa Savage"]'::jsonb,'Ayra Starr',
 'Signed to Mavin Records at just 18 years old.',
 'Ayra Starr''s "Rush" earned her a Grammy nomination and global stardom.'),

('en','community',NULL,'Sports','What is the nickname of Nigeria''s powerhouse women''s national basketball team?',
 '["Super Falcons","D''Tigress","D''Tigers","Naija Queens"]'::jsonb,'D''Tigress',
 'They won 4 straight FIBA Women''s AfroBasket titles and stunned Australia at Paris 2024!',
 'D''Tigress became the first African basketball team (men or women) to reach an Olympic quarterfinal!'),

('en','community',NULL,'Street IQ','In Lagos traffic, what iconic chilled snack is sold in blue foil wraps alongside Gala sausage rolls?',
 '["La Casera","Super Yogo","Fanta","Zobo"]'::jsonb,'La Casera',
 'Gala + cold La Casera = the official Lagos go-slow survival kit.',
 'Gala and cold La Casera apple drink have saved millions of commuters on Third Mainland Bridge.'),

('en','community',NULL,'Nollywood','Which classic Nigerian comedian became beloved across Africa for his hilarious roles before passing in 2024?',
 '["Mr Ibu (John Okafor)","Basketmouth","Bovi","AY Makun"]'::jsonb,'Mr Ibu (John Okafor)',
 'His facial expressions alone could crack up an entire room.',
 'John Okafor ("Mr Ibu") starred in over 200 Nollywood comedies and remains an icon.'),

('en','community',NULL,'Wild Fact','How many time zones does Nigeria use across the entire country?',
 '["1 (WAT, UTC+1)","2","3","4"]'::jsonb,'1 (WAT, UTC+1)',
 'West Africa Time—no daylight saving nonsense!',
 'All 36 states and the FCT run cleanly on West Africa Time (UTC+1) all year.'),

('en','community',NULL,'Afrobeats','Which Nigerian artist went viral worldwide with "Love Nwantiti" on TikTok, hitting multi-platinum across 20+ countries?',
 '["Omah Lay","CKay","Joeboy","Fireboy DML"]'::jsonb,'CKay',
 'The acoustic remix became one of the most Shazamed songs in history.',
 'CKay''s "Love Nwantiti" turned into an unstoppable global phenomenon.'),

('en','community',NULL,'Food','What spicy peppered goat meat delicacy is a staple at Lagos lounges and nightspots?',
 '["Asun","Kilishi","Isi Ewu","Nkwobi"]'::jsonb,'Asun',
 'Smoky chopped goat meat tossed in habanero peppers and onions.',
 'Spicy Asun + chilled drink = undefeated Nigerian night-out combo.'),

('en','community',NULL,'Football','Which country did Nigeria beat 1-0 in the 2013 AFCON final thanks to Sunday Mba''s wonder goal?',
 '["Ivory Coast","Burkina Faso","Ghana","Cameroon"]'::jsonb,'Burkina Faso',
 'Stephen Keshi became only the 2nd man to win AFCON as both player and coach.',
 'Sunday Mba flicked the ball over a defender and volleyed Nigeria to glory in Johannesburg.'),

('en','community',NULL,'Brain Twister','Which month of the year in Nigeria has 28 days?',
 '["February only","All 12 months","September","Only leap years"]'::jsonb,'All 12 months',
 'Read carefully—not "ONLY 28 days"!',
 'Every single month has at least 28 days—gotcha!')
ON CONFLICT DO NOTHING;
