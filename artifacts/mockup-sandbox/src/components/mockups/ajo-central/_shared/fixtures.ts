import { DEMO_TODAY } from "./ajo-shared";

export { DEMO_TODAY };
export const marketMembers = [
  {id:"MW-01",name:"Amina Bello",phone:"0803 555 0101",slot:1,payout:"paid"},
  {id:"MW-02",name:"Grace Eze",phone:"0803 555 0102",slot:1,payout:"paid"},
  {id:"MW-03",name:"Ngozi Okafor",phone:"0803 555 0103",slot:2,payout:"pending"},
  {id:"MW-04",name:"Sarah Adeyemi",phone:"0803 555 0104",slot:2,payout:"pending"},
  {id:"MW-05",name:"Bisi Lawal",phone:"0803 555 0105",slot:3,payout:"pending"},
  {id:"MW-06",name:"Fatima Yusuf",phone:"0803 555 0106",slot:3,payout:"pending"},
  {id:"MW-07",name:"Esther Nwosu",phone:"0803 555 0107",slot:4,payout:"pending"},
  {id:"MW-08",name:"Chika Obi",phone:"0803 555 0108",slot:4,payout:"pending"},
  {id:"MW-09",name:"Zainab Musa",phone:"0803 555 0109",slot:5,payout:"pending"},
  {id:"MW-10",name:"Funmi Adebayo",phone:"0803 555 0110",slot:5,payout:"pending"},
] as const;
export const marketSlots = [
  {number:1,date:"2026-06-05",members:["Amina Bello","Grace Eze"],complete:true},
  {number:2,date:"2026-06-12",members:["Ngozi Okafor","Sarah Adeyemi"],complete:false},
  {number:3,date:"2026-06-19",members:["Bisi Lawal","Fatima Yusuf"],complete:false},
  {number:4,date:"2026-06-26",members:["Esther Nwosu","Chika Obi"],complete:false},
  {number:5,date:"2026-07-03",members:["Zainab Musa","Funmi Adebayo"],complete:false},
] as const;
export const dailyMembers = ["Sarah Adeyemi","Amina Bello","Bisi Lawal","Ngozi Okafor","Esther Nwosu","Chika Obi","Zainab Musa","Funmi Adebayo"];
const marketContributions = marketMembers.map((m,index)=>({
  id:`MW-P-${index+1}`,member:m.name,group:"Market Women",amount:5000,dueDate:DEMO_TODAY,
  receiptDate:index<8?"2026-06-10":"",status:index<8?"received":"outstanding",
  approver:index<8?"Owner preview":"",time:index<8?"9:20 am":""
}));
const dailyContributions = dailyMembers.map((name,index)=>({
  id:`DS-P-${index+1}`,member:name,group:"Daily Savers",amount:2000,dueDate:DEMO_TODAY,
  receiptDate:index<6?"2026-06-10":"",status:index<6?"received":"outstanding",
  approver:index<6?"Owner preview":"",time:index<6?"8:40 am":""
}));
export const contributionFixture = [...marketContributions,...dailyContributions];
export const initialPayouts = marketMembers.map(m=>({
  membershipId:m.id,member:m.name,group:"Market Women",number:m.slot,dueDate:marketSlots[m.slot-1].date,
  amount:25000,status:m.payout,reason:"",actor:m.payout==="paid"?"Owner preview":"",time:m.payout==="paid"?"10:30 am":"",stillLocked:m.payout==="paid"
}));
export const advancePeriods = [
  {date:"2026-06-11",status:"paid"},
  {date:"2026-06-12",status:"unpaid"},
  {date:"2026-06-13",status:"unpaid"},
  {date:"2026-06-14",status:"unpaid"},
  {date:"2026-06-15",status:"unpaid"},
  {date:"2026-06-16",status:"unpaid"},
  {date:"2026-06-17",status:"unpaid"},
  {date:"2026-06-18",status:"unpaid"},
  {date:"2026-06-19",status:"unpaid"},
] as const;
export const dateLabel=(date:string)=>new Date(`${date}T12:00:00`).toLocaleDateString("en-NG",{day:"numeric",month:"short",year:"numeric"});
