const express = require("express");
const app = express();
const cors = require('cors');
const userModel = require("./models/user");
const postModel = require("./models/post");
const cookieParser = require("cookie-parser");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const upload = require("./config/multerconfig");

app.use(cors({
    origin: "http://localhost:4200", 
    credentials: true
}));

app.use(express.json());
app.use(express.urlencoded({extended: true}));
app.use(express.static("public"));
app.use(cookieParser());

app.get('/', (req,res) => {
    res.send("Wellcome to Social Media Project");
})

app.get('/profile/upload', (req,res) => {
    console.log(req.file.filename);
    res.status(201).json({msg: "successful"});
});

app.post('/upload', isLoggedIn, upload.single('img'), async (req, res) => {
    console.log(req.file);
    let user = await userModel.findOne({email: req.user.email});
    user.profilepic = req.file.filename;
    console.log(user.profilepic);
    await user.save();
    res.status(201).json({ message: "Upload successful", filename: req.file.filename });
})


app.post('/register', async (req, res) => {
    let {email, password, headline, name, address} = req.body;

    let user = await userModel.findOne({email: email});
    if(user) return res.status(500).json({success: false, message:"User already registered"});

    bcrypt.genSalt(10, (err, salt) =>{
        bcrypt.hash(password, salt , async (err,hash) => {
            let user = await userModel.create({
                headline,
                email,
                address,
                name,
                password: hash
            });

            let token = jwt.sign({email: email, userid: user._id}, "lnkmksec");
            res.cookie("token", token, { httpOnly: true, secure: process.env.NODE_ENV === 'production' });
            res.status(200).json({success: true, message:"user registered successfuly"});
        })
    } )
})

app.post('/login', async (req, res) => {
    let { email, password } = req.body;

    let user = await userModel.findOne({email});
    if(!user) {
        return res.status(401).json({ success: false, message: "Invalid email or password" });
    }
    bcrypt.compare(password, user.password, (err, result) => {
        if(result) {
            let token = jwt.sign({email: email, userid: user._id}, "lnkmksec");
            res.cookie("token", token, { httpOnly: true, secure: process.env.NODE_ENV === 'production' }); 
            res.status(200).json({ success: true, message: "Login successful", token: token }); 
        } else {
            res.status(401).json({ success: false, message: "Invalid email or password" });
        }
    });
});
app.get('/logout', (req, res) => {
    res.cookie("token","",{ httpOnly: true, expires: new Date(0) });
    res.status(200).json({ message: "Logout successful" });
})

app.get("/profile", isLoggedIn, async (req, res) => {
    let user = await userModel.findOne({email: req.user.email}).populate("posts");
    res.status(200).json(user);
})
app.get("/like/:id", isLoggedIn, async (req, res) => {
    let post = await userModel.findOne({_id: req.params.id}).populate("user");
    
    if(post.likes.indexOf(req.user.userid) === -1){
        post.likes.push(req.user.userid);
    }
    else {
        post.likes.splice(post.likes.indexOf(req.user.userid), 1);
    }
    await post.save();
    res.status(200).json(user);
})
app.get("/Edit/:id", isLoggedIn, async (req, res) => {
    let post = await userModel.findOne({_id: req.params.id}).populate("user");
    
    if(post.likes.indexOf(req.user.userid) === -1){
        post.likes.push(req.user.userid);
    }
    else {
        post.likes.splice(post.likes.indexOf(req.user.userid), 1);
    }
    await post.save();
    res.status(200).json(user);
})

app.post("/post", isLoggedIn, async (req, res) => {
    let user = await userModel.findOne({email: req.user.email});
    let { content } = req.body;

    let post = await postModel.create({
        user: user._id,
        content
    })
    user.posts.push(post._id);
    await user.save();
    res.status(200).json(post);
})

app.get("/post", async (req, res) => {
    try {
        const posts = await postModel.find({})
            .populate('user') 
            .populate('likes'); 

        if (posts.length === 0) {
            console.log("No posts found in the database.");
            return [];
        }
        res.status(200).json(posts);
    } catch (error) {
        console.error("Error fetching posts:", error);
        throw error;
    }
})

function isLoggedIn(req, res, next) {
    const token = req.cookies.token;

    if (!token) { 
        return res.status(401).json({ success: false, message: "You must be logged in" });
    }

    try {
        const data = jwt.verify(token, "lnkmksec");
        req.user = data;
        next();
    } catch (error) {
        console.error("JWT verification error:", error);
        return res.status(401).json({ success: false, message: "Invalid or expired token. Please log in again." });
    }
}

app.listen(3000, console.log("backend running on port 3000"));
