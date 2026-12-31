-- Curated Nigerian Trivia Seed Bank (Levels 1-10 + Community/Friend pools)
-- Safe to run repeatedly thanks to ON CONFLICT DO NOTHING on idx_questions_unique_prompt.

INSERT INTO questions (language, mode, level, category, prompt, options, correct_answer, clue, explanation)
VALUES
-- ==================== LEVEL 1: NAIJA FOUNDATIONS ====================
('en','solo',1,'Geography','What is the capital city of Nigeria?',
 '["Lagos","Abuja","Kano","Port Harcourt"]'::jsonb,'Abuja',
 'It became the capital in December 1991 and sits in the center of the country.',
 'Abuja officially replaced Lagos as Nigeria''s Federal Capital Territory on 12 December 1991.'),

('en','solo',1,'Symbols','What do the two green stripes on the Nigerian flag represent?',
 '["Oil and Gas","Agriculture and Natural Wealth","Rivers Niger and Benue","Peace and Unity"]'::jsonb,'Agriculture and Natural Wealth',
 'Think of fertile land, forests, and farming.',
 'Designed by Michael Taiwo Akinkunmi in 1959, the green stripes stand for Nigeria''s lush agriculture and natural wealth, while white stands for peace.'),

('en','solo',1,'History','In what year did Nigeria gain independence from Britain?',
 '["1957","1960","1963","1966"]'::jsonb,'1960',
 'October 1st of the first year of the 1960s.',
 'Nigeria gained independence on 1 October 1960 and became a republic three years later in 1963.'),

('en','solo',1,'Geography','How many states make up the Federal Republic of Nigeria (excluding the FCT)?',
 '["30","32","36","38"]'::jsonb,'36',
 'Plus the Federal Capital Territory makes 37 jurisdictions.',
 'Nigeria currently has 36 states plus the Federal Capital Territory (Abuja), following the last state creation in 1996.'),

('en','solo',1,'Currency','What is the official currency of Nigeria?',
 '["Cedi","Naira","Shilling","Franc"]'::jsonb,'Naira',
 'Introduced in 1973 to replace the Nigerian pound.',
 'The Naira (₦), subdivided into 100 kobo, replaced the Nigerian pound on 1 January 1973.'),

('en','solo',1,'Geography','Which two major rivers meet at Lokoja in Kogi State?',
 '["Niger and Cross","Niger and Benue","Ogun and Osun","Sokoto and Kaduna"]'::jsonb,'Niger and Benue',
 'They form the iconic Y-shape on Nigeria''s Coat of Arms.',
 'The River Niger and River Benue converge at Lokoja, earning Kogi the nickname "The Confluence State".'),

('en','solo',1,'Sports','What is the nickname of Nigeria''s senior men''s national football team?',
 '["Green Falcons","Super Eagles","Black Stars","Indomitable Lions"]'::jsonb,'Super Eagles',
 'Formerly known as the Green Eagles until the late 1980s.',
 'The Super Eagles have won three Africa Cup of Nations titles (1980, 1994, 2013).'),

('en','solo',1,'Culture','Which Nigerian city is famous as the commercial nerve center and home of Nollywood?',
 '["Ibadan","Lagos","Enugu","Kaduna"]'::jsonb,'Lagos',
 'Nigeria''s former capital on the Atlantic coast.',
 'Lagos is Africa''s largest metropolitan economy and the primary hub of Nollywood and Afrobeats.'),

('en','solo',1,'Food','Which classic Nigerian dish is made from fermented cassava granules stirred into hot water?',
 '["Amala","Eba","Tuwo Shinkafa","Pounded Yam"]'::jsonb,'Eba',
 'Made from garri and often paired with egusi or okra soup.',
 'Eba is prepared by mixing garri (toasted cassava granules) with boiling water into a smooth swallow.'),

('en','solo',1,'Symbols','Which animal sits atop the shield on Nigeria''s Coat of Arms?',
 '["Lion","Eagle","Horse","Leopard"]'::jsonb,'Eagle',
 'A red bird symbolizing strength.',
 'The red eagle atop the Nigerian Coat of Arms represents strength, while the two white horses represent dignity.'),

-- ==================== LEVEL 2: CULTURE & CITIES ====================
('en','solo',2,'Geography','Which Nigerian state is known as the "Centre of Commerce"?',
 '["Lagos","Kano","Anambra","Rivers"]'::jsonb,'Kano',
 'A historic trans-Saharan trading hub in Northern Nigeria.',
 'Kano has been a major commercial and craft center in West Africa for centuries, earning it the slogan "Centre of Commerce".'),

('en','solo',2,'Music','Who is widely regarded as the pioneer of the Afrobeat music genre?',
 '["King Sunny Ade","Fela Anikulapo Kuti","Ebenezer Obey","Majek Fashek"]'::jsonb,'Fela Anikulapo Kuti',
 'He led the band Africa 70 and performed at the Afrika Shrine.',
 'Fela Kuti blended highlife, jazz, funk, and Yoruba percussion to create Afrobeat in the late 1960s and 1970s.'),

('en','solo',2,'Literature','Who wrote the classic Nigerian novel "Things Fall Apart"?',
 '["Wole Soyinka","Chinua Achebe","Ben Okri","Cyprian Ekwensi"]'::jsonb,'Chinua Achebe',
 'Published in 1958, it tells the story of Okonkwo in Umuofia.',
 'Chinua Achebe''s "Things Fall Apart" (1958) is one of the most translated and influential African novels ever written.'),

('en','solo',2,'Geography','Which famous natural rock formation stands prominently near Suleja on the road to Abuja?',
 '["Olumo Rock","Zuma Rock","Idanre Hills","Aso Rock"]'::jsonb,'Zuma Rock',
 'Its silhouette appears on the ₦100 banknote.',
 'Zuma Rock is a 725-meter igneous monolith in Niger State, often called the "Gateway to Abuja".'),

('en','solo',2,'Sports','What is the nickname of Nigeria''s senior women''s national football team?',
 '["Super Queens","Super Falcons","Golden Eaglets","D''Tigress"]'::jsonb,'Super Falcons',
 'Africa''s most decorated women''s national football side.',
 'The Super Falcons have dominated African women''s football, winning more WAFCON titles than any other nation.'),

('en','solo',2,'Culture','The Argungu Fishing Festival is celebrated annually in which Nigerian state?',
 '["Sokoto","Kebbi","Zamfara","Katsina"]'::jsonb,'Kebbi',
 'Located in northwestern Nigeria along the Matan Fada river.',
 'Started in 1934 to mark peace between the Sokoto Caliphate and Kebbi Kingdom, Argungu is UNESCO-recognized heritage.'),

('en','solo',2,'History','Who designed the Nigerian national flag?',
 '["Nnamdi Azikiwe","Michael Taiwo Akinkunmi","Ahmadu Bello","Herbert Macaulay"]'::jsonb,'Michael Taiwo Akinkunmi',
 'He was a 23-year-old engineering student in London in 1959.',
 'Taiwo Akinkunmi won the 1959 national flag design competition; the judges removed a red sun from his original white band.'),

('en','solo',2,'Food','Which leafy soup from Southern Nigeria is traditionally thickened with ground melon seeds?',
 '["Banga","Egusi","Miyan Kuka","Afang"]'::jsonb,'Egusi',
 'Rich in protein-packed white seeds called melon seeds.',
 'Egusi soup uses ground cucurbit (melon) seeds cooked with palm oil, spices, meat/fish, and leafy greens.'),

('en','solo',2,'Geography','In which state is the historic Olumo Rock located?',
 '["Oyo","Ogun","Ondo","Osun"]'::jsonb,'Ogun',
 'Located in Abeokuta, meaning "under the rock".',
 'Olumo Rock in Abeokuta served as a natural fortress for the Egba people during 19th-century inter-tribal wars.'),

('en','solo',2,'Entertainment','Which Nigerian Afrobeats artist won a Grammy Award for Best Global Music Album in 2021 with "Twice as Tall"?',
 '["Wizkid","Burna Boy","Davido","Rema"]'::jsonb,'Burna Boy',
 'Known as the "African Giant".',
 'Burna Boy won Best Global Music Album at the 63rd Grammy Awards in March 2021 for "Twice as Tall".'),

-- ==================== LEVEL 3: HISTORY & LEADERS ====================
('en','solo',3,'History','Who was Nigeria''s first and only Prime Minister?',
 '["Nnamdi Azikiwe","Abubakar Tafawa Balewa","Obafemi Awolowo","Yakubu Gowon"]'::jsonb,'Abubakar Tafawa Balewa',
 'Known as the "Golden Voice of Africa".',
 'Sir Abubakar Tafawa Balewa served as Nigeria''s Prime Minister from 1957 until January 1966.'),

('en','solo',3,'History','Who became Nigeria''s first ceremonial President when the country became a Republic in 1963?',
 '["Obafemi Awolowo","Nnamdi Azikiwe","Ahmadu Bello","Tafawa Balewa"]'::jsonb,'Nnamdi Azikiwe',
 'Affectionately called "Zik of Africa".',
 'Dr. Nnamdi Azikiwe served as Governor-General (1960–1963) and became Nigeria''s first President on 1 October 1963.'),

('en','solo',3,'History','In what year were the Northern and Southern Protectorates of Nigeria amalgamated?',
 '["1900","1914","1922","1945"]'::jsonb,'1914',
 'Carried out by Governor-General Frederick Lugard on January 1st.',
 'Lord Frederick Lugard amalgamated the Northern and Southern Protectorates on 1 January 1914.'),

('en','solo',3,'Literature','Who became the first African to win the Nobel Prize in Literature in 1986?',
 '["Chinua Achebe","Wole Soyinka","Nadine Gordimer","Ngugi wa Thiong''o"]'::jsonb,'Wole Soyinka',
 'Playwright and author of "Death and the King''s Horseman".',
 'Wole Soyinka won the 1986 Nobel Prize in Literature for his wide cultural perspective and poetic drama.'),

('en','solo',3,'History','Who coined the name "Nigeria" in an 1897 essay in The Times of London?',
 '["Frederick Lugard","Flora Shaw","Mary Slessor","Mungo Park"]'::jsonb,'Flora Shaw',
 'A British journalist who later married Lord Lugard.',
 'Flora Shaw suggested "Nigeria" (from "Niger Area") in The Times on 8 January 1897 to distinguish the territories around the Niger.'),

('en','solo',3,'Geography','Which Nigerian city is home to the country''s oldest university, founded in 1948?',
 '["Nsukka","Ibadan","Zaria","Ile-Ife"]'::jsonb,'Ibadan',
 'Started as University College Ibadan, affiliated with the University of London.',
 'The University of Ibadan was founded in 1948 as Nigeria''s first university institution.'),

('en','solo',3,'History','Which Nigerian nationalist founded the Nigerian National Democratic Party (NNDP) in 1923?',
 '["Herbert Macaulay","Anthony Enahoro","Funmilayo Ransome-Kuti","Aminu Kano"]'::jsonb,'Herbert Macaulay',
 'His portrait appears on the ₦1 coin and formerly the ₦1 note.',
 'Herbert Macaulay is widely revered as the "Father of Nigerian Nationalism" and founded the NNDP in 1923.'),

('en','solo',3,'Sports','In what year did Nigeria''s Dream Team win Olympic Football Gold in Atlanta?',
 '["1992","1996","2000","2004"]'::jsonb,'1996',
 'They defeated Brazil in the semifinal and Argentina 3–2 in the final.',
 'Nigeria became the first African nation to win Olympic men''s football gold at Atlanta 1996.'),

('en','solo',3,'History','Which Nigerian woman led the 1947 Abeokuta Women''s Revolt against unfair taxation?',
 '["Margaret Ekpo","Funmilayo Ransome-Kuti","Gambo Sawaba","Queen Amina"]'::jsonb,'Funmilayo Ransome-Kuti',
 'She was also the first Nigerian woman to drive a car and Fela Kuti''s mother.',
 'Funmilayo Ransome-Kuti organized the Abeokuta Women''s Union, successfully forcing the abolition of the flat-rate tax on women.'),

('en','solo',3,'Geography','Which state is home to the Yankari Game Reserve?',
 '["Plateau","Bauchi","Taraba","Gombe"]'::jsonb,'Bauchi',
 'Famous for the Wikki Warm Springs.',
 'Yankari Game Reserve in Bauchi State is Nigeria''s premier wildlife sanctuary and home to the crystal-clear Wikki Warm Springs.'),

-- ==================== LEVEL 4: GEOGRAPHY & HERITAGE ====================
('en','solo',4,'Geography','What is the highest peak in Nigeria?',
 '["Chappal Waddi","Idanre Peak","Obudu Plateau","Shere Hills"]'::jsonb,'Chappal Waddi',
 'Located in Taraba State near the Cameroon border inside Gashaka-Gumti.',
 'Chappal Waddi ("Mountain of Death") rises to about 2,419 meters in Taraba State.'),

('en','solo',4,'Heritage','The ancient Nok terracotta sculptures are primarily associated with which region of Nigeria?',
 '["Niger Delta","Middle Belt / Kaduna-Plateau","Borno Basin","Cross River"]'::jsonb,'Middle Belt / Kaduna-Plateau',
 'Named after the village of Nok in southern Kaduna State.',
 'The Nok culture flourished from roughly 1000 BCE to 300 CE, producing sub-Saharan Africa''s earliest known life-sized terracottas.'),

('en','solo',4,'Heritage','Which UNESCO World Heritage Site in Osun State is dedicated to the Yoruba goddess of fertility?',
 '["Sukur Cultural Landscape","Osun-Osogbo Sacred Grove","Sungbo''s Eredo","Benin Moat"]'::jsonb,'Osun-Osogbo Sacred Grove',
 'Located along the banks of the Osun River outside Osogbo.',
 'The Osun-Osogbo Sacred Grove was inscribed as a UNESCO World Heritage Site in 2005.'),

('en','solo',4,'Geography','Which Nigerian state has the largest land area?',
 '["Borno","Niger","Taraba","Kaduna"]'::jsonb,'Niger',
 'Home to Kainji, Shiroro, and Jebba hydroelectric dams.',
 'Niger State covers roughly 76,363 km², making it the largest state in Nigeria by land area.'),

('en','solo',4,'Geography','Which Nigerian state has the smallest land area?',
 '["Anambra","Lagos","Ebonyi","Abia"]'::jsonb,'Lagos',
 'Despite being the smallest geographically, it has one of the largest populations.',
 'Lagos State covers about 3,577 km², the smallest land area among Nigeria''s 36 states.'),

('en','solo',4,'Heritage','The Sukur Cultural Landscape, Nigeria''s first UNESCO World Heritage Site, is located in which state?',
 '["Adamawa","Borno","Yobe","Taraba"]'::jsonb,'Adamawa',
 'Perched on a hilltop in the Mandara Mountains.',
 'Inscribed in 1999, Sukur in Adamawa State features the Hidi''s palace, terraced fields, and ancient iron-smelting heritage.'),

('en','solo',4,'Geography','Where is the Ikogosi Warm Springs, where warm and cold springs flow side by side, located?',
 '["Ondo State","Ekiti State","Osun State","Kwara State"]'::jsonb,'Ekiti State',
 'Situated in a quiet town in southwestern Nigeria.',
 'Ikogosi Warm Springs in Ekiti State is renowned for its rare confluence of a naturally warm spring and a cold spring.'),

('en','solo',4,'Culture','Which ancient Nigerian kingdom was famous for its bronze plaques and intricate brass castings?',
 '["Oyo Empire","Kingdom of Benin","Kanem-Bornu","Jukun Kingdom"]'::jsonb,'Kingdom of Benin',
 'Located in present-day Edo State.',
 'The Guild of Bronze Casters of the Kingdom of Benin created masterworks spanning centuries, many looted in 1897.'),

('en','solo',4,'Geography','Which state is home to the Obudu Mountain Resort (formerly Obudu Cattle Ranch)?',
 '["Akwa Ibom","Cross River","Enugu","Abia"]'::jsonb,'Cross River',
 'Located in the southeastern highlands bordering Cameroon.',
 'Obudu Mountain Resort sits on the Obudu Plateau in Cross River State at over 1,500 meters elevation.'),

('en','solo',4,'Culture','Which Nigerian ethnic group celebrates the annual New Yam Festival known as "Iri Ji" or "Iwa Ji"?',
 '["Igbo","Tiv","Kanuri","Ijaw"]'::jsonb,'Igbo',
 'Marks the end of the harvest and gratitude for a bountiful yam season.',
 'Iri Ji Ohuru is a deeply revered Igbo cultural festival celebrating the harvest of the king of crops—yam.'),

-- ==================== LEVEL 5: CIVICS, ECONOMY & INFRASTRUCTURE ====================
('en','solo',5,'Economy','In what year was commercial crude oil first discovered in Nigeria at Oloibiri?',
 '["1951","1956","1960","1967"]'::jsonb,'1956',
 'Discovered by Shell-BP in present-day Bayelsa State.',
 'Oil was struck in commercial quantities at Oloibiri in January 1956, with exports beginning in 1958.'),

('en','solo',5,'Civics','How many senators sit in the Nigerian Senate?',
 '["72","108","109","360"]'::jsonb,'109',
 'Three from each of the 36 states, plus one from the FCT.',
 'The Senate has 109 seats (3 per state × 36 + 1 for the FCT), while the House of Representatives has 360 seats.'),

('en','solo',5,'History','Which Nigerian statesman moved the famous 1953 motion for "Self-Government in 1956"?',
 '["Obafemi Awolowo","Anthony Enahoro","S.L. Akintola","Jaja Wachuku"]'::jsonb,'Anthony Enahoro',
 'He was a young Action Group lawmaker from Ishan (present-day Edo State).',
 'Chief Anthony Enahoro moved the landmark motion in the Federal House of Representatives on 31 March 1953.'),

('en','solo',5,'Infrastructure','Which hydroelectric power station, completed in 1968 on the River Niger, was Nigeria''s first major dam?',
 '["Shiroro Dam","Kainji Dam","Jebba Dam","Zungeru Dam"]'::jsonb,'Kainji Dam',
 'Creates one of Africa''s largest artificial lakes in Niger State.',
 'Kainji Dam was built between 1964 and 1968 across the River Niger with an initial generating capacity of 760 MW.'),

('en','solo',5,'Economy','Which Nigerian economist became the first African and first woman Director-General of the World Trade Organization?',
 '["Amina J. Mohammed","Ngozi Okonjo-Iweala","Arunma Oteh","Dora Akunyili"]'::jsonb,'Ngozi Okonjo-Iweala',
 'She previously served twice as Nigeria''s Minister of Finance.',
 'Dr. Ngozi Okonjo-Iweala assumed office as WTO Director-General on 1 March 2021.'),

('en','solo',5,'Civics','In what year did Nigeria transition to its current Fourth Republic with uninterrupted democratic rule?',
 '["1993","1998","1999","2003"]'::jsonb,'1999',
 'May 29th marked the inauguration of President Olusegun Obasanjo.',
 'Nigeria''s Fourth Republic began on 29 May 1999 under the 1999 Constitution.'),

('en','solo',5,'Infrastructure','Which bridge in Lagos was, at its completion in 1990, the longest bridge in Africa at 11.8 km?',
 '["Carter Bridge","Eko Bridge","Third Mainland Bridge","Lekki-Ikoyi Link Bridge"]'::jsonb,'Third Mainland Bridge',
 'Connects Lagos Island across the Lagos Lagoon to the Mainland.',
 'The Third Mainland Bridge opened in 1990 and remained Africa''s longest bridge until Cairo''s 6th October Bridge expansion.'),

('en','solo',5,'Economy','Which Nigerian bank note features the portrait of Sir Ahmadu Bello?',
 '["₦50","₦100","₦200","₦500"]'::jsonb,'₦200',
 'The Premier of the Northern Region appears on this green-tinted note.',
 'Sir Ahmadu Bello appears on the ₦200 note; Obafemi Awolowo is on ₦100, Nnamdi Azikiwe on ₦500, and Aliyu Mai-Bornu & Clement Isong on ₦1000.'),

('en','solo',5,'Civics','What does the acronym NYSC stand for in Nigeria?',
 '["National Youth Sports Council","National Youth Service Corps","Nigerian Young Scholars Commission","National Youth Skills Center"]'::jsonb,'National Youth Service Corps',
 'Established in 1973 to foster national unity among university graduates.',
 'General Yakubu Gowon''s administration established the NYSC by Decree No. 24 on 22 May 1973.'),

('en','solo',5,'Economy','Which state hosts the Dangote Petroleum Refinery, Africa''s largest single-train refinery?',
 '["Rivers","Lagos","Delta","Akwa Ibom"]'::jsonb,'Lagos',
 'Located in the Lekki Free Trade Zone.',
 'The 650,000-barrel-per-day Dangote Refinery is situated in Ibeju-Lekki, Lagos State.'),

-- ==================== LEVEL 6: SCIENCE, ARTS & INNOVATION ====================
('en','solo',6,'Science','What was the name of Nigeria''s first satellite, launched into orbit in September 2003?',
 '["NigComSat-1","NigeriaSat-1","NaijaOrbit-1","AbujaSat-1"]'::jsonb,'NigeriaSat-1',
 'An Earth-observation microsatellite launched from Plesetsk, Russia.',
 'NigeriaSat-1 was launched on 27 September 2003 as part of the Disaster Monitoring Constellation.'),

('en','solo',6,'Arts','Which Nigerian author won the Booker Prize in 1991 for "The Famished Road"?',
 '["Chimamanda Ngozi Adichie","Ben Okri","Helon Habila","Teju Cole"]'::jsonb,'Ben Okri',
 'The novel follows Azaro, an abiku (spirit child).',
 'Ben Okri won the 1991 Booker Prize for "The Famished Road", becoming one of the youngest winners in the prize''s history.'),

('en','solo',6,'Science','Which Nigerian-American computer scientist won the 1989 Gordon Bell Prize for parallel computing oil reservoir simulations?',
 '["Philip Emeagwali","Jelani Aliyu","Oluwole Adepoju","Ndubuisi Ekekwe"]'::jsonb,'Philip Emeagwali',
 'He used the Connection Machine to run 65,000 processors in parallel.',
 'Philip Emeagwali won the 1989 Gordon Bell Prize (Price/Performance category) for his Connection Machine petroleum reservoir simulation.'),

('en','solo',6,'Arts','Who sculpted the famous "Eyo" and "Sango" statues and painted "Tutu", Nigeria''s "Mona Lisa"?',
 '["Bruce Onobrakpeya","Ben Enwonwu","Yusuf Grillo","Uche Okeke"]'::jsonb,'Ben Enwonwu',
 'His 1974 portrait of Ife princess Adetutu Ademiluyi fetched over £1.2 million.',
 'Ben Enwonwu MBE (1917–1994) was Nigeria''s pioneering modernist painter and sculptor.'),

('en','solo',6,'Innovation','Which Nigerian car designer led the exterior design of the Chevrolet Volt at General Motors?',
 '["Innocent Chukwuma","Jelani Aliyu","Oscar Onyema","Iyinoluwa Aboyeji"]'::jsonb,'Jelani Aliyu',
 'Born in Sokoto, he later became Director-General of NADDC.',
 'Jelani Aliyu designed the Chevrolet Volt and became one of the most celebrated African automotive designers.'),

('en','solo',6,'Literature','Which Chimamanda Ngozi Adichie novel won the 2007 Orange Prize for Fiction?',
 '["Purple Hibiscus","Half of a Yellow Sun","Americanah","Notes on Grief"]'::jsonb,'Half of a Yellow Sun',
 'Set before and during the Nigerian Civil War (1967–1970).',
 '"Half of a Yellow Sun" won the 2007 Orange Broadband Prize for Fiction and was later voted "Best of the Best" of the prize''s 25-year history.'),

('en','solo',6,'Health','Which Nigerian doctor famously prevented Ebola from spreading widely in Lagos in July 2014 at great personal sacrifice?',
 '["Olikoye Ransome-Kuti","Ameyo Stella Adadevoh","Dora Akunyili","Chikwe Ihekweazu"]'::jsonb,'Ameyo Stella Adadevoh',
 'Lead consultant physician at First Consultants Medical Centre, Obalende.',
 'Dr. Ameyo Stella Adadevoh accurately diagnosed index patient Patrick Sawyer and insisted on quarantining him, saving countless lives.'),

('en','solo',6,'Music','Which legendary Nigerian highlife musician released the timeless hit "Sweet Mother" in 1976?',
 '["Victor Uwaifo","Prince Nico Mbarga","Osita Osadebe","Oliver De Coque"]'::jsonb,'Prince Nico Mbarga',
 'Sung in Nigerian Pidgin English with his band Rocafil Jazz.',
 '"Sweet Mother" sold over 13 million copies and was voted Africa''s favorite song by BBC listeners in 2004.'),

('en','solo',6,'Tech','Which Nigerian fintech became Africa''s first startup acquired by Stripe (in 2020 for over $200M)?',
 '["Flutterwave","Paystack","Interswitch","Opay"]'::jsonb,'Paystack',
 'Co-founded by Shola Akinlade and Ezra Olubi in 2015.',
 'Stripe acquired Lagos-based Paystack in October 2020 in a landmark deal for African tech.'),

('en','solo',6,'Sports','Which Nigerian sprinter set the women''s 100m hurdles World Record of 12.12 seconds in 2022?',
 '["Blessing Okagbare","Tobi Amusan","Ese Brume","Chioma Ajunwa"]'::jsonb,'Tobi Amusan',
 'She achieved the feat at the 2022 World Athletics Championships in Eugene, Oregon.',
 'Tobi Amusan shattered the world record in the semifinals (12.12s) and won Nigeria''s first-ever World Athletics Championships gold.'),

-- ==================== LEVEL 7: PRE-COLONIAL EMPIRES & KINGDOMS ====================
('en','solo',7,'History','Which legendary 16th-century warrior queen expanded the Hausa kingdom of Zazzau (Zaria)?',
 '["Queen Idia","Queen Amina","Moremi Ajasoro","Queen Kambasa"]'::jsonb,'Queen Amina',
 'Known for building defensive earthen walls ("Ganuwar Amina") around conquered cities.',
 'Queen Amina of Zazzau ruled for over 30 years in the late 16th century, expanding trade routes and fortifications across Hausaland.'),

('en','solo',7,'History','Which empire in northeastern Nigeria lasted over a thousand years around Lake Chad?',
 '["Sokoto Caliphate","Kanem-Bornu Empire","Nupe Kingdom","Igala Kingdom"]'::jsonb,'Kanem-Bornu Empire',
 'Ruled by the Sayfawa dynasty and later the El-Kanemi dynasty.',
 'The Kanem-Bornu Empire flourished from the 9th century into the 19th century as a center of Islamic scholarship and trade.'),

('en','solo',7,'History','Who founded the Sokoto Caliphate in 1804?',
 '["Muhammadu Bello","Usman dan Fodio","El-Kanemi","Alimi"]'::jsonb,'Usman dan Fodio',
 'A Fulani Islamic scholar and reformer born in Gobir.',
 'Shehu Usman dan Fodio led the Fulani reform movement from 1804, establishing the Sokoto Caliphate—one of Africa''s largest 19th-century states.'),

('en','solo',7,'History','In the Old Oyo Empire, what was the title of the council of seven noble kingmakers who checked the Alaafin''s power?',
 '["Ogboni","Oyo Mesi","Eso Ikoyi","Are Ona Kakanfo"]'::jsonb,'Oyo Mesi',
 'Led by the Bashorun, they could present an empty calabash to a tyrannical king.',
 'The Oyo Mesi served as a constitutional check on the Alaafin in the Old Oyo political system.'),

('en','solo',7,'History','Which 16th-century Benin Queen Mother''s ivory pendant mask became the iconic emblem of FESTAC ''77?',
 '["Queen Moremi","Queen Idia","Emotan","Omu Okwei"]'::jsonb,'Queen Idia',
 'Mother of Oba Esigie, she was the first Iyoba (Queen Mother) of Benin.',
 'The 16th-century ivory mask of Queen Idia served as the official symbol of the Second World Black and African Festival of Arts and Culture (FESTAC ''77).'),

('en','solo',7,'History','Which Igbo-Ukwu archaeological site revealed 9th-century leaded bronze vessels and intricate beadwork?',
 '["Nsukka","Igbo-Ukwu","Arochukwu","Nri"]'::jsonb,'Igbo-Ukwu',
 'Excavated by Thurstan Shaw in Anambra State in 1959–1960.',
 'The Igbo-Ukwu bronzes date to the 9th century CE, predating Benin and Ife bronzes by centuries.'),

('en','solo',7,'History','Which heroine of Ile-Ife infiltrated the Igbo raiders'' camp to discover the secret of their raffia disguises?',
 '["Queen Idia","Moremi Ajasoro","Efunsetan Aniwura","Inikpi"]'::jsonb,'Moremi Ajasoro',
 'She discovered their terrifying outfits were dry raffia that could be defeated with fire torches.',
 'Queen Moremi Ajasoro saved Ile-Ife through courage and intelligence and is honored across Yorubaland.'),

('en','solo',7,'History','Which 19th-century merchant-king founded the kingdom of Opobo and resisted British trade monopolies?',
 '["King Nana of Itsekiri","King Jaja of Opobo","King Kosoko","King Pepple"]'::jsonb,'King Jaja of Opobo',
 'Born Jubo Jubogha, he rose from enslavement to lead the Anna Pepple House before founding Opobo in 1869.',
 'King Jaja of Opobo controlled palm oil exports directly with Europe until the British deported him to Saint Vincent in 1887.'),

('en','solo',7,'History','What was the title of the supreme military field marshal of the Old Oyo Empire?',
 '["Bashorun","Aare Ona Kakanfo","Balogun","Oba"]'::jsonb,'Aare Ona Kakanfo',
 'Traditionally expected to return victorious from war or not return at all.',
 'The Aare Ona Kakanfo commanded the imperial cavalry and army of the Oyo Empire.'),

('en','solo',7,'History','Which monumental earthwork in Ogun State is considered one of the largest ancient fortifications in Africa?',
 '["Benin Iya","Sungbo''s Eredo","Kano City Walls","Ganuwar Amina"]'::jsonb,'Sungbo''s Eredo',
 'A 160-kilometer system of ramparts and ditches around Ijebu-Ode.',
 'Built around the 9th–11th century, Sungbo''s Eredo is a massive moat-and-rampart system honoring Bilikisu Sungbo.'),

-- ==================== LEVEL 8: SPORTS, DIPLOMACY & GLOBAL IMPACT ====================
('en','solo',8,'Sports','Who was the first Nigerian athlete to win an individual Olympic Gold Medal?',
 '["Mary Onyali","Chioma Ajunwa","Falilat Ogunkoya","Hakeem Olajuwon"]'::jsonb,'Chioma Ajunwa',
 'She won the women''s long jump at Atlanta 1996 with a leap of 7.12m.',
 'Police officer Chioma Ajunwa made history at the 1996 Atlanta Olympics as Nigeria''s first individual Olympic gold medalist.'),

('en','solo',8,'Diplomacy','Which Nigerian served as the third Commonwealth Secretary-General from 1990 to 2000?',
 '["Ibrahim Gambari","Emeka Anyaoku","Joseph Garba","Tijjani Muhammad-Bande"]'::jsonb,'Emeka Anyaoku',
 'A veteran diplomat from Obosi, Anambra State.',
 'Chief Emeka Anyaoku played a vital role in supporting South Africa''s transition out of apartheid during his decade leading the Commonwealth.'),

('en','solo',8,'Sports','Which Nigerian basketball legend led the Houston Rockets to back-to-back NBA championships in 1994 and 1995?',
 '["Dikembe Mutombo","Hakeem Olajuwon","Al-Farouq Aminu","Festus Ezeli"]'::jsonb,'Hakeem Olajuwon',
 'Nicknamed "The Dream" and born in Lagos.',
 'Hakeem "The Dream" Olajuwon is an NBA Hall of Famer, 1994 MVP, and two-time Finals MVP.'),

('en','solo',8,'Diplomacy','Which Nigerian jurist served as President of the International Court of Justice (ICJ) in The Hague (1982–1985)?',
 '["Charles Onyeama","Taslim Olawale Elias","Bola Ajibola","Adetokunbo Ademola"]'::jsonb,'Taslim Olawale Elias',
 'He also served as Nigeria''s first Attorney-General and Chief Justice.',
 'Judge Taslim Olawale Elias was a towering figure in international law and the first African President of the ICJ.'),

('en','solo',8,'Sports','How many times has Nigeria won the FIFA U-17 World Cup (Golden Eaglets), a world record?',
 '["3","4","5","6"]'::jsonb,'5',
 '1985, 1993, 2007, 2013, and 2015.',
 'Nigeria''s Golden Eaglets hold the all-time record with five FIFA U-17 World Cup trophies.'),

('en','solo',8,'Media','In what year did Nigeria launch Western Nigeria Television (WNTV), Africa''s first television station?',
 '["1955","1959","1960","1962"]'::jsonb,'1959',
 'Launched in Ibadan under Premier Obafemi Awolowo on October 31st.',
 'WNTV began broadcasting on 31 October 1959—the very first television station in Africa.'),

('en','solo',8,'Culture','In what year did Lagos host FESTAC, the landmark global celebration of Black and African culture?',
 '["1973","1977","1979","1982"]'::jsonb,'1977',
 'The National Arts Theatre in Iganmu was built for this festival.',
 'FESTAC ''77 ran from 15 January to 12 February 1977, welcoming over 16,000 artists from 56 nations.'),

('en','solo',8,'Health','Who led NAFDAC from 2001 to 2008 and famously waged war against counterfeit drugs in Nigeria?',
 '["Ngozi Okonjo-Iweala","Dora Akunyili","Oby Ezekwesili","Mojisola Adeyeye"]'::jsonb,'Dora Akunyili',
 'A pharmacist and professor from Anambra State.',
 'Prof. Dora Akunyili dramatically reduced counterfeit medicines in Nigeria and survived an assassination attempt for her integrity.'),

('en','solo',8,'Sports','Which Nigerian striker won the 1994 African Footballer of the Year and scored Nigeria''s first-ever FIFA World Cup goal?',
 '["Rashidi Yekini","Jay-Jay Okocha","Nwankwo Kanu","Daniel Amokachi"]'::jsonb,'Rashidi Yekini',
 'Remembered for grabbing the net in celebration against Bulgaria at USA ''94.',
 'Rashidi Yekini remains Nigeria''s all-time top men''s international goalscorer with 37 goals.'),

('en','solo',8,'Diplomacy','In 1975, Nigeria and Togo spearheaded the creation of which West African regional bloc?',
 '["African Union","ECOWAS","AfCFTA","Lake Chad Basin Commission"]'::jsonb,'ECOWAS',
 'Its treaty was signed in Lagos on 28 May 1975.',
 'The Economic Community of West African States (ECOWAS) was founded via the Treaty of Lagos in 1975 and is headquartered in Abuja.'),

-- ==================== LEVEL 9: DEEP NIGERIAN HISTORY & CONSTITUTIONS ====================
('en','solo',9,'Constitutional Law','Which colonial constitution first introduced the elective principle into Nigeria in 1922?',
 '["Richards Constitution","Clifford Constitution","Macpherson Constitution","Lyttelton Constitution"]'::jsonb,'Clifford Constitution',
 'Provided four elected seats—three for Lagos and one for Calabar.',
 'The 1922 Clifford Constitution introduced limited franchise elections in Lagos and Calabar, sparking Nigeria''s first political parties.'),

('en','solo',9,'Constitutional Law','Which 1954 colonial constitution formally established federalism in Nigeria?',
 '["Richards Constitution","Macpherson Constitution","Lyttelton Constitution","Independence Constitution"]'::jsonb,'Lyttelton Constitution',
 'Named after British Colonial Secretary Oliver Lyttelton.',
 'The 1954 Lyttelton Constitution created a true federal structure with Exclusive, Concurrent, and Residual legislative lists.'),

('en','solo',9,'History','Which newspaper, founded in 1859 in Abeokuta by Rev. Henry Townsend, was Nigeria''s first newspaper?',
 '["Lagos Times","Iwe Irohin","West African Pilot","Daily Times"]'::jsonb,'Iwe Irohin',
 'Initially published in Yoruba to promote literacy.',
 'Iwe Irohin fun awon ara Egba ati Yoruba debuted in December 1859 as Nigeria''s pioneering newspaper.'),

('en','solo',9,'Geography','Which Nigerian river is the longest river lying entirely within Nigeria''s borders?',
 '["River Kaduna","River Benue","River Ogun","River Gongola"]'::jsonb,'River Kaduna',
 'It flows for roughly 550 km from the Jos Plateau into the River Niger.',
 'While the Niger and Benue cross international borders, the River Kaduna (550 km) is the longest river fully contained inside Nigeria.'),

('en','solo',9,'History','Who was the first indigenous Chief Justice of Nigeria (1958–1972)?',
 '["Taslim Elias","Adetokunbo Ademola","Darnley Alexander","Mohammed Bello"]'::jsonb,'Adetokunbo Ademola',
 'Son of the Alake of Abeokuta and a Knight of the British Empire.',
 'Sir Adetokunbo Ademola led Nigeria''s Supreme Court through independence and its first decade as a sovereign nation.'),

('en','solo',9,'Arts','Which Nigerian composer and organist wrote the music for Nigeria''s current national anthem "Nigeria, We Hail Thee" (1960/2024)?',
 '["Benedict Odiase","Frances Benda","Fela Sowande","Akin Euba"]'::jsonb,'Frances Benda',
 'Lyrics were written by Lillian Jean Williams; Nigeria restored it in May 2024.',
 '"Nigeria, We Hail Thee" had lyrics by Lillian Jean Williams and music by Frances Benda; "Arise, O Compatriots" (1978–2024) was composed by Benedict Odiase.'),

('en','solo',9,'Science','In 1973, Nigeria switched from left-hand driving to right-hand driving on which exact date?',
 '["1 January 1973","2 April 1972","1 October 1972","29 May 1973"]'::jsonb,'2 April 1972',
 'Actually happened on Easter Sunday in April 1972 to harmonize with neighboring West African nations.',
 'Nigeria changed over from left-hand to right-hand traffic on Sunday, 2 April 1972 (a year before switching to Naira).'),

('en','solo',9,'History','Who was the first Nigerian female Senior Advocate of Nigeria (SAN), conferred in 1981?',
 '["Aloma Mariam Mukhtar","Folake Solanke","Kudirat Kekere-Ekun","Stella Omiyi"]'::jsonb,'Folake Solanke',
 'She was also the first African President of Zonta International.',
 'Chief Folake Solanke broke barriers in 1981 as Nigeria''s first female Senior Advocate of Nigeria.'),

('en','solo',9,'History','Who became the first female Chief Justice of Nigeria in 2012?',
 '["Kudirat Kekere-Ekun","Aloma Mariam Mukhtar","Mary Odili","Amina Augie"]'::jsonb,'Aloma Mariam Mukhtar',
 'She previously became the first female lawyer from Northern Nigeria in 1967.',
 'Justice Aloma Mariam Mukhtar served as Chief Justice of Nigeria from July 2012 to November 2014.'),

('en','solo',9,'Economy','Which city hosted Nigeria''s first Stock Exchange when trading began in 1961?',
 '["Abuja","Lagos","Kano","Port Harcourt"]'::jsonb,'Lagos',
 'Originally incorporated as the Lagos Stock Exchange in 1960.',
 'The Lagos Stock Exchange started operations in 1961 with 19 listed securities before becoming the Nigerian Stock Exchange (now NGX).'),

-- ==================== LEVEL 10: GRANDMASTER NAIJA ====================
('en','solo',10,'History','What was the name of the famous 1929 anti-colonial protest organized by women across Eastern Nigeria?',
 '["Abeokuta Revolt","Aba Women''s War","Enugu Coal Strike","Ekumeku Movement"]'::jsonb,'Aba Women''s War',
 'Known in Igbo as "Ogu Umunwanyi", sparked by rumors of taxing women and warrant chief abuses.',
 'The 1929 Aba Women''s War (Ogu Umunwanyi) forced British colonial authorities to abolish the corrupt Warrant Chief system.'),

('en','solo',10,'History','Which pre-colonial resistance movement in western Igboland (Anioma) fought British forces for over 30 years (1883–1914)?',
 '["Satiru Uprising","Ekumeku Movement","Aro Expedition","Ijebu War"]'::jsonb,'Ekumeku Movement',
 'An underground guerrilla alliance whose name evokes something "unstoppable" or "silent".',
 'The Ekumeku Movement used decentralized guerrilla warfare across Anioma territory for three decades against the Royal Niger Company and Britain.'),

('en','solo',10,'Literature','Which 1952 novel by Amos Tutuola was the first African novel published in English outside Africa to gain international acclaim?',
 '["Jagwa Nana","The Palm-Wine Drinkard","People of the City","The Concubine"]'::jsonb,'The Palm-Wine Drinkard',
 'Praised by poet Dylan Thomas for its vivid Yoruba mythic storytelling.',
 'Amos Tutuola''s "The Palm-Wine Drinkard" (1952) pioneered African speculative fiction in global literature.'),

('en','solo',10,'Architecture','Which iconic cultural landmark in Iganmu, Lagos, built ahead of FESTAC ''77, was modeled after the Palace of Culture and Sports in Varna, Bulgaria?',
 '["Tafawa Balewa Square","National Arts Theatre","ECOWAS Secretariat","Central Bank Tower"]'::jsonb,'National Arts Theatre',
 'Shaped like a military cap in Lagos, completed in 1976.',
 'The National Arts Theatre in Iganmu, Lagos, was modeled after the Palace of Culture and Sports in Varna, Bulgaria.'),

('en','solo',10,'Geography','Which Nigerian state shares borders with the highest number of other Nigerian states (nine states plus the FCT)?',
 '["Kogi","Kaduna","Plateau","Nasarawa"]'::jsonb,'Kogi',
 'The Confluence State sits at the geographic crossroads of central Nigeria.',
 'Kogi State borders 9 states (Nasarawa, Benue, Enugu, Anambra, Edo, Ondo, Ekiti, Kwara, Niger) plus the FCT—more than any other state in Nigeria!'),

('en','solo',10,'Science','Which Nigerian mathematician became the first Black person to earn a PhD in Mathematics from a British university (University of London, 1950)?',
 '["Chike Obi","Adegoke Olubummo","James Ezeilo","Grace Alele-Williams"]'::jsonb,'Chike Obi',
 'He later earned his PhD at Cambridge in 1950 and was also a prominent politician.',
 'Prof. Chike Obi earned his PhD in Mathematics from Pembroke College, Cambridge in 1950; Prof. Grace Alele-Williams became Nigeria''s first female university Vice-Chancellor (UNIBEN, 1985).'),

('en','solo',10,'History','In what year was the Royal Niger Company''s charter revoked, bringing its territories under direct British Crown rule?',
 '["1886","1897","1900","1914"]'::jsonb,'1900',
 'On 1 January of the turn of the 20th century, the Protectorate of Northern Nigeria was proclaimed.',
 'Britain revoked the Royal Niger Company''s charter on 31 December 1899 and assumed direct administration on 1 January 1900.'),

('en','solo',10,'Music','Which Nigerian musicologist and composer is celebrated as the "Father of Modern Nigerian Art Music"?',
 '["Fela Sowande","Ayo Bankole","Laz Ekwueme","T.K.E. Phillips"]'::jsonb,'Fela Sowande',
 'His "African Suite" (1955) blended Yoruba melodies with Western orchestral idioms.',
 'Fela Sowande (1905–1987) bridged Nigerian folk traditions and classical symphonic composition on the global stage.'),

('en','solo',10,'History','Who became the first female Vice-Chancellor of a Nigerian university when appointed at the University of Benin in 1985?',
 '["Bolaji Akinsanya","Grace Alele-Williams","Ndi Okereke-Onyiuke","Ebun Oyagbola"]'::jsonb,'Grace Alele-Williams',
 'A trailblazing mathematics professor born in Warri.',
 'Prof. Grace Alele-Williams made history in 1985 as the first woman to lead a Nigerian university (UNIBEN).'),

('en','solo',10,'Culture','What is the traditional writing and graphic communication system developed by the Ejagham and neighboring peoples of southeastern Nigeria?',
 '["Ajami","Nsibidi","Adinkra","Tifinagh"]'::jsonb,'Nsibidi',
 'Used on ukara cloth, calabashes, and architecture for centuries across Cross River and Igboland.',
 'Nsibidi is an ancient indigenous ideographic script used across Cross River, Akwa Ibom, and parts of Igboland.'),

-- ==================== COMMUNITY RANKED BONUS QUESTIONS ====================
('en','community',NULL,'Geography','Which Nigerian state is known by the slogan "Food Basket of the Nation"?',
 '["Kano","Benue","Kaduna","Taraba"]'::jsonb,'Benue',
 'Its fertile river valley produces massive yields of yams, soybeans, and citrus.',
 'Benue State is celebrated as Nigeria''s "Food Basket of the Nation" due to its rich agricultural output.'),

('en','community',NULL,'Sports','Which Nigerian footballer was nicknamed "So Good They Named Him Twice"?',
 '["Nwankwo Kanu","Jay-Jay Okocha","Finidi George","Victor Osimhen"]'::jsonb,'Jay-Jay Okocha',
 'Famous for dazzling skills at Bolton Wanderers, PSG, and the Super Eagles.',
 'Augustine "Jay-Jay" Okocha earned the iconic chant from Bolton Wanderers fans during his Premier League spell.'),

('en','community',NULL,'Entertainment','Which Nigerian filmmaker directed the critically acclaimed 2009 thriller "The Figurine" (Araromire)?',
 '["Tunde Kelani","Kunle Afolayan","Mo Abudu","Kemi Adetiba"]'::jsonb,'Kunle Afolayan',
 'Often credited with ushering in the "New Nollywood" cinema wave.',
 'Kunle Afolayan''s "The Figurine" elevated theatrical production values in modern Nigerian cinema.'),

('en','community',NULL,'Geography','Which Nigerian city is famous for its ancient Kano-style dye pits, the Kofar Mata Dye Pits, operating since 1498?',
 '["Zaria","Kano","Katsina","Sokoto"]'::jsonb,'Kano',
 'Africa''s oldest surviving indigo dye pits.',
 'The Kofar Mata Dye Pits in Kano have produced indigo-dyed textiles continuously for over five centuries.'),

('en','community',NULL,'Sports','In 2023, who became the first Nigerian player since Nwankwo Kanu (1999) to win the CAF African Footballer of the Year?',
 '["Ademola Lookman","Victor Osimhen","Samuel Chukwueze","Wilfred Ndidi"]'::jsonb,'Victor Osimhen',
 'He led Napoli to their first Serie A title in 33 years as league top scorer.',
 'Victor Osimhen won the 2023 CAF Men''s Player of the Year (and Ademola Lookman followed up by winning it in 2024!).'),

('en','community',NULL,'Culture','Which state is home to the annual Calabar Carnival, billed as "Africa''s Biggest Street Party"?',
 '["Rivers","Cross River","Akwa Ibom","Lagos"]'::jsonb,'Cross River',
 'Held every December in its capital city.',
 'Launched in 2004, the Calabar Carnival draws revelers and cultural troupes from across Nigeria and the world every December.'),

('en','community',NULL,'History','Which Nigerian town was the capital of the Oil Rivers Protectorate and Nigeria''s first colonial capital before Lagos?',
 '["Warri","Calabar","Bonny","Badagry"]'::jsonb,'Calabar',
 'A historic coastal port city in Cross River State.',
 'Calabar served as the administrative headquarters of the Oil Rivers and Niger Coast Protectorates before Lagos became capital.'),

('en','community',NULL,'Food','Which traditional Northern Nigerian spiced grilled meat skewer is coated in yaji (groundnut-ginger spice)?',
 '["Kilishi","Suya","Peppersoup","Asun"]'::jsonb,'Suya',
 'Its dried, jerky-like cousin is called kilishi.',
 'Suya is Nigeria''s beloved street-food delicacy—thinly sliced beef marinated in roasted peanut spice (yaji) and grilled over open flames.'),

('en','community',NULL,'Music','Which Nigerian singer became the first African artist to surpass 1 billion streams on Spotify with a single track ("Calm Down" remix)?',
 '["Wizkid","Rema","Burna Boy","Tems"]'::jsonb,'Rema',
 'From Benin City, signed to Jonzing World / Mavin Records.',
 'Rema''s "Calm Down" (with Selena Gomez) became the first African-led song to hit 1 billion Spotify streams and topped global charts.'),

('en','community',NULL,'Geography','Which Nigerian state is nicknamed the "Home of Peace and Tourism" and is famed for its temperate Jos climate?',
 '["Bauchi","Plateau","Nasarawa","Kaduna"]'::jsonb,'Plateau',
 'Its capital Jos sits on a high rocky highland over 1,200 meters above sea level.',
 'Plateau State is known for its cool highland climate, rock formations, and scenic waterfalls.'),

('en','community',NULL,'Literature','Which Nigerian poet and playwright wrote "The Trials of Brother Jero" and "The Lion and the Jewel"?',
 '["J.P. Clark","Wole Soyinka","Ola Rotimi","Femi Osofisan"]'::jsonb,'Wole Soyinka',
 'Nobel Laureate whose satires blend sharp humor with Yoruba folklore.',
 '"The Lion and the Jewel" and "The Trials of Brother Jero" are among Wole Soyinka''s most performed comedies.'),

('en','community',NULL,'History','In which coastal Lagos town was Nigeria''s first storey building constructed in 1845?',
 '["Epe","Badagry","Ikorodu","Victoria Island"]'::jsonb,'Badagry',
 'Built by CMS missionaries including Rev. Henry Townsend and later inhabited by Samuel Ajayi Crowther.',
 'The historic 1845 storey building in Badagry still stands today as a museum of early missionary and literary history.')
ON CONFLICT DO NOTHING;
