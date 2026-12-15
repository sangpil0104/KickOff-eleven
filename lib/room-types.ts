export type Room = {id:string;title:string;host_name:string;guest_name:string|null;host_club:string|null;guest_club:string|null;host_ready:number;guest_ready:number;status:'waiting'|'selecting'|'playing'|'ended';host_seen:number;guest_seen:number|null;created_at:number; role?:0|1; offer?:string|null;answer?:string|null};
export type Session = {id:string;token:string;role:0|1};
