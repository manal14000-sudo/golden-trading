// رسائل الصفقة في التليجرام (تحقق الأهداف، الدعم والمقاومة، التحديثات، الإغلاق)
// تنزل كرد على رسالة الصفقة الأصلية، حتى تبقى كل أخبار الصفقة مربوطة فيها.
// إذا ما عندنا رقم الرسالة الأصلية، أو انحذفت، تنزل الرسالة عادية.

export function telegramReplyTo(
  messageId: unknown
): number | null {
  const id = Number(messageId);

  return Number.isInteger(id) && id > 0
    ? id
    : null;
}

// يُدمج في جسم sendMessage / sendPhoto (JSON).
export function telegramReplyParameters(
  messageId: unknown
): {
  reply_parameters?: {
    message_id: number;
    allow_sending_without_reply: true;
  };
} {
  const id = telegramReplyTo(messageId);

  return id
    ? {
        reply_parameters: {
          message_id: id,
          allow_sending_without_reply: true,
        },
      }
    : {};
}
