import React from "react";
export const wallTime = (minutes=0) => new Date(Date.now() + (420+minutes)*60000).toISOString().slice(0,16);
export function Deadline({t}){
  return <label>{t("Hẹn kiểm tra · UTC+7","Check again · UTC+7")}
    <input type="datetime-local" name="due" defaultValue={wallTime(30)} required/>
    <small>{t("Gợi ý 30 phút cho diễn tập. Điều chỉnh theo ca trực.","30 minute rehearsal suggestion. Adjust for your shift.")}</small>
  </label>
}
