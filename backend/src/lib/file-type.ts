export const allowedMimeTypes=['application/pdf','application/vnd.openxmlformats-officedocument.presentationml.presentation','text/plain'] as const;
export type AllowedMimeType=typeof allowedMimeTypes[number];
export function sniffMime(buf:Buffer):AllowedMimeType|null {
  if(buf.subarray(0,5).toString()==='%PDF-')return allowedMimeTypes[0];
  if(buf.length>=4&&buf[0]===0x50&&buf[1]===0x4b&&[3,5,7].includes(buf[2])&&[4,6,8].includes(buf[3]))return buf.includes(Buffer.from('ppt/presentation.xml'))?allowedMimeTypes[1]:null;
  if(buf.length&&!buf.includes(0)){try{new TextDecoder('utf-8',{fatal:true}).decode(buf);return allowedMimeTypes[2]}catch{}}
  return null;
}
