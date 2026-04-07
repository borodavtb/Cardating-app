export interface MatchedUser {
  matched_user_id: string;
  full_name: string;
  car_model: string;
  car_photo_url: string | null;
  last_message: string | null;
  last_message_at: string | null;
}

export interface Message {
  id: string;
  created_at: string;
  sender_id: string;
  receiver_id: string;
  text: string;
}