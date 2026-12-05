const mongoose =require('mongoose');


const reportSchema = new mongoose.Schema({
     reporter_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    targetType: { type: String, enum: ['profile', 'video', 'photo'], required: true },
    targetId: { type: String, required: true },          
    reportedUser_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reason: {
      type: String,
      enum: ['inappropriate', 'spam', 'harassment', 'fake', 'other'],
      required: true,
    } 

});
reportSchema.index({report_id:1, targetType:1, targetId:1})
module.exports = mongoose.model.('Report',reportSchema);