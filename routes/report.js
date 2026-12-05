const express = require('express');
const  router = express.Router();
const  Report = require('../schemas/reportSchema');
const chekFbToken = require('./midFirebaseToken');
const checkCurrentUser = require('./checkCurrentUser');


router.route('/')
.post (chekFbToken, checkCurrentUser,async (req,res)=>{

    try{
        const {reason,reportedUser_id, targetType, targetId}=  req.body;
        if (!['profile','video','photo'].includes(targetType)||  
        !['inappropriate', 'spam', 'harassment', 'fake', 'other'].includes(reason)||! targetId){
            return res.status(400).json({sucess:false, message:'invalide report '})
        };
        if(String(reportedUser_id)===String(req.currentUser_id)){
            return res.status(400).json({message: ' you cant report your self'})
        }

        await Report.create({
            reporter_id: req.currentUser._id,
            targetType,
            targetId,
            reportedUser_id,
            reason

        });
        res.status(200).json({success:true, message:"report sent"})


    }catch(error){
        if(error.code===11000){
            return res.status(200).json({ success: true, message: 'You already reported this.' });
        }
        console.log('repport error:',error);
        res.status(500).json({success:false, message:'server error'})

    }

    

});

module.exports = router