const mongoose = require('mongoose');
const opts = { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } };
const userSchema = new mongoose.Schema({
  name:{type:String,required:true,trim:true,minlength:2,maxlength:80},
  email:{type:String,required:true,unique:true,lowercase:true,trim:true},
  phone:{type:String,default:''}, password_hash:{type:String,required:true},
  role:{type:String,enum:['user','admin'],default:'user'}, last_login:{type:Date}
},opts);
const productSchema = new mongoose.Schema({
  manufacturer_id:{type:Number,default:1}, name:{type:String,required:true,trim:true},
  alias:{type:String,required:true,unique:true}, short_description:{type:String,default:''},
  description:{type:String,default:''}, price:{type:Number,required:true,min:0},
  image:{type:String,default:'images/coat.jpg'}, available:{type:Boolean,default:true},
  meta_keywords:{type:String,default:''},meta_description:{type:String,default:''},meta_title:{type:String,default:''},
  category:{type:String,enum:['women','men','accessories'],default:'women'}, category_id:{type:mongoose.Schema.Types.ObjectId,ref:'Category'}
},opts);
const propertySchema = new mongoose.Schema({product_id:{type:mongoose.Schema.Types.ObjectId,ref:'Product',required:true},property_name:String,property_value:String,property_price:{type:Number,default:0}},opts);
const imageSchema = new mongoose.Schema({product_id:{type:mongoose.Schema.Types.ObjectId,ref:'Product',required:true},image:String,title:String},opts);
const categorySchema = new mongoose.Schema({name:{type:String,required:true,unique:true},alias:{type:String,required:true,unique:true}},opts);
const feedbackSchema = new mongoose.Schema({user_id:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true},subject:{type:String,required:true},message:{type:String,required:true,minlength:10},rating:{type:Number,min:1,max:5},status:{type:String,enum:['new','in_progress','resolved'],default:'new'}},opts);
const sessionSchema = new mongoose.Schema({user_id:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true},session_token:{type:String,required:true,unique:true},ip_address:String,user_agent:String,expires_at:Date},opts);
const actionSchema = new mongoose.Schema({user_id:{type:mongoose.Schema.Types.ObjectId,ref:'User'},action:{type:String,required:true},page:String},opts);
const cartSchema = new mongoose.Schema({user_id:{type:mongoose.Schema.Types.ObjectId,ref:'User',unique:true,required:true},items:[{product_id:{type:mongoose.Schema.Types.ObjectId,ref:'Product'},product_key:String,name:String,price:Number,quantity:{type:Number,min:1}}]},opts);
module.exports = {
 User:mongoose.model('User',userSchema), Product:mongoose.model('Product',productSchema),
 ProductProperty:mongoose.model('ProductProperty',propertySchema), ProductImage:mongoose.model('ProductImage',imageSchema),
 Category:mongoose.model('Category',categorySchema), Feedback:mongoose.model('Feedback',feedbackSchema),
 UserSession:mongoose.model('UserSession',sessionSchema), UserAction:mongoose.model('UserAction',actionSchema),
 Cart:mongoose.model('Cart',cartSchema)
};
