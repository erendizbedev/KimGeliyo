/* Uzun Türkçe adlarla sahte sunucu verisi */
const T0=global.T0,GUN=864e5,SAAT=36e5;
const kisi=(id,ad,ku,o={})=>({id,full_name:ad,username:ku,avatar_url:null,privacy:'public',can_see_details:true,follow_status:'following',follows_me:true,...o});
const K=[kisi('k1','Muhammed Abdurrahman Küçükçekmecelioğlu','abdurrahman_kucukcek'),kisi('k2','Elif Yılmaz','elifyilmaz'),kisi('k3','Şükriye Çiğdem Hacıömeroğlu','sukriyecigdem.hacio'),kisi('k4','Zeynep Ak','zeynep',{follow_status:'none'}),kisi('k5','Can Öztürk','canozturk',{follow_status:'requested',follows_me:false}),kisi('k6','Ayşe Nur Büyükkarabacakoğlu','aysenur.buyukkarabac',{can_see_details:false,username:null,privacy:'private',follow_status:'none',follows_me:false}),kisi('k7','Mert Demir','mertdemir'),kisi('k8','Selin Kaya','selinkaya')];
const ben=kisi('ben','Doktor Fatih Karamanoğlu','doktor',{follow_status:'none'});
const tepki=(a=0,b=0,c=0)=>({heart:{count:a,mine:!!a,users:K.slice(0,a)},like:{count:b,mine:false,users:K.slice(0,b)},eyes:{count:c,mine:false,users:K.slice(0,c)}});
const izin=(o={})=>({can_rsvp:false,can_mark_attendance:false,can_close:false,can_delete:false,can_comment:false,can_support:false,can_react_to_comments:false,...o});
const dav=(ks,r)=>ks.map((k,i)=>({...k,rsvp:r[i%r.length],excuse:r[i%r.length]==='notGoing'?'İstanbul dışında olacağım, bir sonraki buluşmaya mutlaka gelirim':null,attended:null,responded_at:T0-SAAT*i}));
function ev(o){const inv=o.invitees||[];return{my_role:'owner',owner:ben,location:{name:'Moda Sahil Çay Bahçesi ve Kahvaltı Salonu',address:'Caferağa Mah. Moda Cad. No:128/A Kadıköy, İstanbul'},details:'Herkes kendi sevdiği bir şeyi getirsin, çay ve simit bizden.',notes:'Yağmur yağarsa içeride oturuyoruz.',invite_card_id:null,created_at:T0-3*GUN,closed_at:null,needs_closing:false,reactions:tepki(2,1,3),comments:[],permissions:izin(),counts:{going:inv.filter(i=>i.rsvp==='going').length,not_going:inv.filter(i=>i.rsvp==='notGoing').length,pending:inv.filter(i=>i.rsvp==='pending').length},...o,invitees:inv}}
const ETK=[
 ev({id:'e1',reason:'kahvalti',title:'Geleneksel Cumartesi Kahvaltısı ve Doğum Günü Buluşması',starts_at:T0+4*GUN+19*SAAT,has_parola:true,parola:'4821',invitees:dav(K,['going','going','going','pending','notGoing']),permissions:izin({can_delete:true,can_support:true})}),
 ev({id:'e2',my_role:'invitee',owner:K[0],reason:'dogum-gunu',title:'Doğum Günü – Elif',starts_at:T0+2*GUN+4*SAAT,invitees:dav([ben,...K.slice(1,5)],['pending','going','going']),permissions:izin({can_rsvp:true,can_support:true})}),
 ev({id:'e3',my_role:'invitee',owner:K[2],reason:'hali-saha',title:'Halı Saha',starts_at:T0+5*GUN,invitees:dav([ben,...K.slice(3,7)],['going','pending']),permissions:izin({can_rsvp:true,can_support:true})}),
 ev({id:'e4',reason:'sinema',title:'Sinema Gecesi',starts_at:T0+9*GUN,location:null,invitees:dav(K.slice(0,3),['pending']),permissions:izin({can_delete:true})}),
 ev({id:'e5',reason:'okey-partisi',title:'Okey Partisi',starts_at:T0-2*SAAT,needs_closing:true,invitees:dav(K.slice(0,5),['going','going','pending']),permissions:izin({can_mark_attendance:true,can_close:true})}),
 ev({id:'e6',reason:'mangal',title:'Mangal Keyfi',starts_at:T0-12*GUN,closed_at:T0-11*GUN,invitees:dav(K.slice(0,6),['going']).map((k,i)=>({...k,attended:i!==2})),comments:[{id:'y1',author:K[0],text:'Harika bir gündü, köfteler için ayrıca teşekkürler! Bir dahaki sefere tatlı bizden, söz.',created_at:T0-10*GUN,reactions:tepki(2,1,0),can_delete:true},{id:'y2',author:K[1],text:'Çok eğlendik 🎉',created_at:T0-10*GUN+SAAT,reactions:tepki(),can_delete:false}],permissions:izin({can_comment:true,can_react_to_comments:true,can_support:true})}),
 ev({id:'e7',my_role:'invitee',owner:K[1],reason:'kahve',title:'Kahve ve Sohbet',starts_at:T0-20*GUN,closed_at:T0-19*GUN,invitees:dav([ben,...K.slice(2,4)],['going']).map(k=>({...k,attended:true})),permissions:izin({can_comment:true})}),
];
const bil=(id,type,u,o={})=>({id,type,created_at:T0-Number(id.slice(1))*3*SAAT,read:Number(id.slice(1))>4,user:u,event:null,rsvp:null,...o});
const BIL=[bil('b1','event_invite',K[0],{event:{id:'e2',title:'Doğum Günü – Elif'}}),bil('b2','follow_request',K[5]),bil('b3','event_rsvp',K[2],{event:{id:'e1',title:ETK[0].title},rsvp:'going'}),bil('b4','event_comment',K[1],{event:{id:'e6',title:'Mangal Keyfi'}}),bil('b5','follow_accepted',K[6]),bil('b9','event_cancelled',K[2],{event:{id:null,title:'Piknik'}}),bil('b20','event_closed',K[1],{event:{id:'e7',title:'Kahve ve Sohbet'}})];
const SB=(key,name,s)=>({key,name,condition:'',min_score:s,min_kept:3,min_keep_rate:0,min_organizers:0,min_invited:0});
const ST={stats:{score:165,invited:24,organized:12,kept:11,broke:1,declined_with_excuse:2,declined_no_excuse:0,organizers:4,keep_rate:.917},badges:[SB('sozune-sadik','Sözüne Sadık',130)],next_badge:SB('kesin-gelir','Kesin Gelir',180)};
const ST0={stats:{score:100,invited:0,organized:0,kept:0,broke:0,declined_with_excuse:0,declined_no_excuse:0,organizers:0,keep_rate:0},badges:[],next_badge:SB('sozune-sadik','Sözüne Sadık',130)};
const prof={id:'ben',full_name:ben.full_name,username:'doktor',avatar_url:null,bio:'Hafta sonu buluşmalarının değişmez organizatörü. Kahve, halı saha, mangal; hangisi olursa varım!',birth_date:'1989-12-02',city:'Kahramanmaraş',favorite_reasons:['kahvalti','hali-saha','yastik-partisi'],privacy:'public'};
module.exports.cevap=(m,p,S={})=>{const bos=S.bos;const t=(b)=>({status:200,body:b});
 if(S.hata&&!p.startsWith('/auth'))return{status:500,body:{error:'server_error'}};
 if(S.bekle&&!p.startsWith('/auth'))return 'bekle';
 if(p==='/auth/me')return t({user:bos?{...prof,bio:null,city:null,favorite_reasons:[],birth_date:null}:prof,has_recovery_code:!bos});
 if(p.startsWith('/me/entitlement'))return t(S.premium?{premium:true,source:'test',monthly_limit:null,used_this_month:3,resets_at:T0+9*GUN,period:'2026-12'}:{premium:false,source:'none',monthly_limit:2,used_this_month:S.sinir?2:1,resets_at:T0+9*GUN,period:'2026-12'});
 if(p==='/me/stats'||/^\/users\/[^/]+\/stats/.test(p))return t(bos?ST0:ST);
 if(p==='/me/settings')return t({settings:{app_sounds:true}});
 if(p==='/me/notifications')return t(bos?{notifications:[],unread:0}:{notifications:BIL,unread:S.cok?128:4});
 if(p==='/me/follow-requests')return t({requests:bos?[]:[{...K[5],requested_at:T0-GUN},{...K[4],requested_at:T0-2*GUN}]});
 if(p==='/me/following')return t({users:bos?[]:K.filter(k=>k.follow_status==='following')});
 if(p==='/me/followers')return t({users:bos?[]:K});
 if(p.startsWith('/users/search'))return t({users:bos?[]:K});
 let x;if((x=/^\/users\/([^/?]+)$/.exec(p))){const k=K.find(k=>k.id===x[1]);return k?t({user:{...k,bio:k.can_see_details?'Kahve tutkunu, pazar yürüyüşlerinin müdavimi.':null,city:'Afyonkarahisar',favorite_reasons:['kahve','piknik'],followers_count:1284,following_count:312}}):{status:404,body:{error:'user_not_found'}}}
 if(p.startsWith('/events?'))return t({events:bos?[]:S.az?ETK.slice(5):S.canlisiz?ETK.filter(e=>e.id!=='e5'):ETK});
 if((x=/^\/events\/([^/?]+)/.exec(p))){const e=ETK.find(e=>e.id===x[1]);return e?t({event:e}):{status:404,body:{error:'event_not_found'}}}
 if((x=/^\/users\/([^/?]+)\/events/.exec(p)))return t({events:ETK.slice(5)});
 return t({});};
