require('dotenv').config();
const express=require('express'), mongoose=require('mongoose'), bcrypt=require('bcrypt'), session=require('express-session');
const MongoStore=require('connect-mongo'), helmet=require('helmet'), rateLimit=require('express-rate-limit');
const path=require('path'), crypto=require('crypto');
const M=require('./models'), V=require('./validation');
const app=express();
app.set('trust proxy',1); // hosting runs behind an HTTPS proxy: needed for secure cookies and rate limiting
const PORT=process.env.PORT||3000, MONGO_URI=process.env.MONGODB_URI||'mongodb://127.0.0.1:27017/nova_shop';
app.use(helmet({contentSecurityPolicy:false}));
app.use(express.json({limit:'100kb'})); app.use(express.urlencoded({extended:false}));
app.use(session({name:'nova.sid',secret:process.env.SESSION_SECRET||'change-this-secret-before-deployment',resave:false,saveUninitialized:false,store:MongoStore.create({mongoUrl:MONGO_URI,collectionName:'sessions'}),cookie:{httpOnly:true,sameSite:'lax',secure:process.env.NODE_ENV==='production',maxAge:7*24*60*60*1000}}));
app.use(express.static(path.join(__dirname,'..','public'),{index:'index.html'}));
const auth=(req,res,next)=>req.session.userId?next():res.status(401).json({error:'Необходима авторизация'});
const admin=(req,res,next)=>req.session.role==='admin'?next():res.status(403).json({error:'Доступ только для администратора'});
async function logAction(userId,action,page){if(userId) await M.UserAction.create({user_id:userId,action,page});}
async function seed(){
 const categories=[['Женская одежда','women'],['Мужская одежда','men'],['Аксессуары','accessories']];
 for(const [name,alias] of categories) await M.Category.updateOne({alias},{$setOnInsert:{name,alias}},{upsert:true});
 const items=[
 ['coat','Пальто Urban',12900,'women','images/coat.jpg','Шерсть · Графит'],
 ['shirt','Рубашка Soft',4200,'women','images/shirt.jpg','Хлопок · Молочный'],
 ['dress','Платье Line',6900,'women','images/dress.jpg','Вискоза · Шоколад'],
 ['hoodie','Худи Basic',5600,'men','images/hoodie.jpg','Хлопок · Серый'],
 ['jacket','Куртка Field',7900,'men','images/jacket.jpg','Хлопок · Оливковый'],
 ['pants','Брюки Form',3900,'men','images/pants.jpg','Хлопок · Чёрный'],
 ['bag','Сумка Daily',3900,'accessories','images/bag.jpg','Эко-кожа · Чёрный'],
 ['cap','Кепка Mono',1900,'accessories','images/cap.jpg','Хлопок · Бежевый'],
 ['scarf','Шарф Warm',2400,'accessories','images/scarf.jpg','Шерсть · Песочный']];
 for(const [alias,name,price,category,image,short_description] of items) {
  const cat=await M.Category.findOne({alias:category});
  await M.Product.updateOne({alias},{$setOnInsert:{alias,name,price,category,category_id:cat?cat._id:null,image,short_description,description:short_description,available:true}},{upsert:true});
 }
 if(process.env.ADMIN_EMAIL&&process.env.ADMIN_PASSWORD){
  const email=process.env.ADMIN_EMAIL.toLowerCase();
  if(!await M.User.exists({email})) await M.User.create({name:'NOVA Admin',email,password_hash:await bcrypt.hash(process.env.ADMIN_PASSWORD,12),role:'admin'});
 }
}
app.get('/api/health',(req,res)=>res.json({ok:true,database:mongoose.connection.readyState===1?'connected':'disconnected'}));
app.post('/api/register',rateLimit({windowMs:15*60*1000,limit:10}),async(req,res)=>{
 const parsed=V.registerSchema.safeParse(req.body); if(!parsed.success)return res.status(400).json({error:parsed.error.issues[0].message});
 const d=parsed.data; if(await M.User.exists({email:d.email.toLowerCase()}))return res.status(409).json({error:'Этот email уже зарегистрирован'});
 const user=await M.User.create({name:d.name,email:d.email,password_hash:await bcrypt.hash(d.password,12),phone:d.phone});
 req.session.userId=user.id;req.session.role=user.role;
 await M.UserSession.create({user_id:user.id,session_token:req.sessionID,ip_address:req.ip,user_agent:req.get('user-agent'),expires_at:new Date(Date.now()+7*864e5)});
 await logAction(user.id,'register','/');res.status(201).json({id:user.id,name:user.name,email:user.email,role:user.role});
});
app.post('/api/login',rateLimit({windowMs:15*60*1000,limit:20}),async(req,res)=>{
 const parsed=V.loginSchema.safeParse(req.body);if(!parsed.success)return res.status(400).json({error:'Проверьте email и пароль'});
 const user=await M.User.findOne({email:req.body.email.toLowerCase()});if(!user||!await bcrypt.compare(req.body.password,user.password_hash))return res.status(401).json({error:'Неверный email или пароль'});
 req.session.userId=user.id;req.session.role=user.role;user.last_login=new Date();await user.save();
 await M.UserSession.create({user_id:user.id,session_token:req.sessionID,ip_address:req.ip,user_agent:req.get('user-agent'),expires_at:new Date(Date.now()+7*864e5)});
 await logAction(user.id,'login','/');res.json({id:user.id,name:user.name,email:user.email,role:user.role});
});
app.post('/api/logout',auth,async(req,res)=>{await logAction(req.session.userId,'logout','/');await M.UserSession.deleteOne({session_token:req.sessionID});req.session.destroy(()=>res.json({ok:true}));});
app.get('/api/profile',auth,async(req,res)=>{const u=await M.User.findById(req.session.userId).select('-password_hash');res.json(u);});
app.put('/api/profile',auth,async(req,res)=>{
 const name=String(req.body.name||'').trim(),email=String(req.body.email||'').trim().toLowerCase();
 if(name.length<2||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return res.status(400).json({error:'Укажите корректные имя и email'});
 if(await M.User.exists({email,_id:{$ne:req.session.userId}}))return res.status(409).json({error:'Email уже используется'});
 const u=await M.User.findByIdAndUpdate(req.session.userId,{name,email,phone:String(req.body.phone||'')},{new:true}).select('-password_hash');
 await logAction(u.id,'profile_update','/account.html');res.json(u);
});
app.put('/api/password',auth,async(req,res)=>{const u=await M.User.findById(req.session.userId);if(!await bcrypt.compare(String(req.body.old_password||''),u.password_hash))return res.status(400).json({error:'Старый пароль указан неверно'});if(String(req.body.new_password||'').length<8)return res.status(400).json({error:'Новый пароль должен быть не короче 8 символов'});u.password_hash=await bcrypt.hash(req.body.new_password,12);await u.save();res.json({ok:true});});
app.post('/api/feedback',auth,async(req,res)=>{
 const parsed=V.feedbackSchema.safeParse(req.body);if(!parsed.success)return res.status(400).json({error:parsed.error.issues[0].message});
 const f=await M.Feedback.create({user_id:req.session.userId,subject:parsed.data.subject,message:parsed.data.message,rating:parsed.data.rating});
 await logAction(req.session.userId,'feedback_created','/contacts.html');res.status(201).json(f);
});
app.get('/api/feedback',auth,async(req,res)=>res.json(await M.Feedback.find({user_id:req.session.userId}).sort({created_at:-1})));
app.get('/api/products',async(req,res)=>{res.set('Cache-Control','no-store');res.json(await M.Product.find({available:true}).sort({created_at:1}));});
app.get('/api/search',async(req,res)=>{const q=String(req.query.q||'').trim();if(q.length<2)return res.json([]);const safe=q.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');const products=await M.Product.find({available:true,$or:[{name:{$regex:safe,$options:'i'}},{description:{$regex:safe,$options:'i'}},{short_description:{$regex:safe,$options:'i'}}]}).limit(30);if(req.session.userId){req.session.searchHistory=[...(req.session.searchHistory||[]),q].slice(-10);await logAction(req.session.userId,'search',q);}res.json(products);});
app.post('/api/session/viewed',async(req,res)=>{const id=String(req.body.product_id||'').slice(0,80);req.session.lastViewed=[...(req.session.lastViewed||[]),id].slice(-5);if(req.session.userId)await logAction(req.session.userId,'view_product',id);res.json({ok:true,lastViewed:req.session.lastViewed});});
app.get('/api/session/state',(req,res)=>res.json({lastViewed:req.session.lastViewed||[],cart:req.session.cart||[],searchHistory:req.session.searchHistory||[]}));
app.get('/api/actions',auth,async(req,res)=>res.json(await M.UserAction.find({user_id:req.session.userId}).sort({created_at:-1}).limit(30)));
app.get('/api/cart',auth,async(req,res)=>{const c=await M.Cart.findOne({user_id:req.session.userId});res.json(c?.items||[]);});
app.put('/api/cart',auth,async(req,res)=>{if(!Array.isArray(req.body.items))return res.status(400).json({error:'Некорректная корзина'});const items=req.body.items.slice(0,50).map(i=>({product_key:String(i.id||i.product_key||''),name:String(i.name||'').slice(0,150),price:Math.max(0,Number(i.price)||0),quantity:Math.max(1,Math.min(99,Number(i.quantity)||1))}));req.session.cart=items;await M.Cart.findOneAndUpdate({user_id:req.session.userId},{items},{upsert:true,new:true});res.json({ok:true});});
app.get('/api/admin/products',auth,admin,async(req,res)=>{const sort=req.query.sort==='price_desc'?{price:-1}:req.query.sort==='price_asc'?{price:1}:{created_at:-1};res.json(await M.Product.find().sort(sort));});
app.post('/api/admin/products',auth,admin,async(req,res)=>{const p=V.productSchema.safeParse(req.body);if(!p.success)return res.status(400).json({error:p.error.issues[0].message});res.status(201).json(await M.Product.create(p.data));});
app.put('/api/admin/products/:id',auth,admin,async(req,res)=>{const p=V.productSchema.safeParse(req.body);if(!p.success)return res.status(400).json({error:p.error.issues[0].message});res.json(await M.Product.findByIdAndUpdate(req.params.id,p.data,{new:true,runValidators:true}));});
app.delete('/api/admin/products/:id',auth,admin,async(req,res)=>{await M.Product.findByIdAndDelete(req.params.id);await M.ProductProperty.deleteMany({product_id:req.params.id});await M.ProductImage.deleteMany({product_id:req.params.id});res.json({ok:true});});
app.get('/api/admin/users',auth,admin,async(req,res)=>res.json(await M.User.find().select('-password_hash').sort({created_at:-1})));
app.patch('/api/admin/users/:id/role',auth,admin,async(req,res)=>{if(!['user','admin'].includes(req.body.role))return res.status(400).json({error:'Некорректная роль'});res.json(await M.User.findByIdAndUpdate(req.params.id,{role:req.body.role},{new:true}).select('-password_hash'));});
app.get('/api/admin/feedback',auth,admin,async(req,res)=>res.json(await M.Feedback.find().populate('user_id','name email').sort({created_at:-1})));
app.patch('/api/admin/feedback/:id',auth,admin,async(req,res)=>{if(!['new','in_progress','resolved'].includes(req.body.status))return res.status(400).json({error:'Некорректный статус'});res.json(await M.Feedback.findByIdAndUpdate(req.params.id,{status:req.body.status},{new:true}));});
app.use('/api',(err,req,res,next)=>{console.error(err);res.status(500).json({error:'Внутренняя ошибка сервера'});});
mongoose.connect(MONGO_URI).then(async()=>{await seed();app.listen(PORT,'0.0.0.0',()=>console.log(`NOVA server: http://localhost:${PORT}`));}).catch(err=>{console.error('MongoDB connection failed:',err.message);process.exit(1);});
