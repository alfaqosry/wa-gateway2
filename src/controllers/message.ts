import { Hono } from "hono";
import { createKeyMiddleware } from "../middlewares/key.middleware";
import { requestValidator } from "../middlewares/validation.middleware";
import { z } from "zod";
import * as whatsapp from "wa-multi-session";
import { HTTPException } from "hono/http-exception";

export const createMessageController = () => {
  const app = new Hono();

  const sendMessageSchema = z.object({
    session: z.string(),
    to: z.string(),
    text: z.string(),
    is_group: z.boolean().optional(),
  });

  app.post(
    "/send-text",
    createKeyMiddleware(),
    requestValidator("json", sendMessageSchema),
    async (c) => {
      const payload = c.req.valid("json");
      const isExist = whatsapp.getSession(payload.session);
      console.log(isExist);
      if (!isExist) {
        throw new HTTPException(400, {
          message: "Session does not exist",
        });
      }
      let to = payload.to.trim().replace(/[^0-9]/g, '');

      if (to.startsWith('08')) {
        to = '628' + to.substring(2);
      } else if (to.startsWith('8')) {
        to = '62' + to;
      }
      payload.to = to;

      await whatsapp.sendTyping({
        sessionId: payload.session,
        to: payload.to,
        duration: Math.min(5000, payload.text.length * 100),
        isGroup: payload.is_group,
      });

      const response = await whatsapp.sendTextMessage({
        sessionId: payload.session,
        to: payload.to,
        text: payload.text,
        isGroup: payload.is_group,
      });

      return c.json({
        data: response,
      });
    }
  );

  /**
   * @deprecated
   * This endpoint is deprecated, use POST /send-text instead
   */
  app.get(
    "/send-text",
    createKeyMiddleware(),
    requestValidator("query", sendMessageSchema),
    async (c) => {
      const payload = c.req.valid("query");
      const isExist = whatsapp.getSession(payload.session);
      if (!isExist) {
        throw new HTTPException(400, {
          message: "Session does not exist",
        });
      }

      let to = payload.to.trim().replace(/[^0-9]/g, '');

      if (to.startsWith('08')) {
        to = '628' + to.substring(2);
      } else if (to.startsWith('8')) {
        to = '62' + to;
      }
      payload.to = to;

      console.log(payload);
      const response = await whatsapp.sendTextMessage({
        sessionId: payload.session,
        to: payload.to,
        text: payload.text,
      });

      return c.json({
        data: response,
        plyalout: payload.to,
      });
    }
  );

  app.post(
    "/send-image",
    createKeyMiddleware(),
    requestValidator(
      "json",
      sendMessageSchema.merge(
        z.object({
          image_url: z.string(),
        })
      )
    ),
    async (c) => {
      const payload = c.req.valid("json");
      const isExist = whatsapp.getSession(payload.session);
      if (!isExist) {
        throw new HTTPException(400, {
          message: "Session does not exist",
        });
      }

      let to = payload.to.trim().replace(/[^0-9]/g, '');

      if (to.startsWith('08')) {
        to = '628' + to.substring(2);
      } else if (to.startsWith('8')) {
        to = '62' + to;
      }
      payload.to = to;

      await whatsapp.sendTyping({
        sessionId: payload.session,
        to: payload.to,
        duration: Math.min(5000, payload.text.length * 100),
        isGroup: payload.is_group,
      });

      const response = await whatsapp.sendImage({
        sessionId: payload.session,
        to: payload.to,
        text: payload.text,
        media: payload.image_url,
        isGroup: payload.is_group,
      });

      return c.json({
        data: response,
      });
    }
  );

  app.post(
    "/send-bulk",
    createKeyMiddleware(),
    requestValidator(
      "json",
      z.object({
        session: z.string(),
        messages: z.array(
          z.object({
            to: z.string(),
            text: z.string(),
            is_group: z.boolean().optional(),
            document_url: z.string().optional(),
            document_name: z.string().optional(),
            image_url: z.string().optional(),
          })
        ),
      })
    ),
    async (c) => {
      const payload = c.req.valid("json");

      const session = payload.session;
      const isExist = whatsapp.getSession(session);

      console.log(isExist);
      if (!isExist) {
        throw new HTTPException(400, {
          message: "Session does not exist",
        });
      }


      const results: any[] = [];

      // Jalankan pengiriman paralel tapi dengan batas agar tidak overload
      await Promise.all(
        payload.messages.map(async (msg) => {
          try {
            let to = msg.to.trim().replace(/[^0-9]/g, "");
            if (to.startsWith("08")) {
              to = "628" + to.substring(2);
            } else if (to.startsWith("8")) {
              to = "62" + to;
            }

            // Ketik sebentar untuk simulasi "typing"
            await whatsapp.sendTyping({
              sessionId: session,
              to,
              duration: Math.min(5000, msg.text.length * 100),
              isGroup: msg.is_group,
            });

            let response;
            if (msg.document_url) {
              response = await whatsapp.sendDocument({
                sessionId: session,
                to,
                text: msg.text,
                media: msg.document_url,
                filename: msg.document_name ?? "file.pdf",
                isGroup: msg.is_group,
              });
            } else if (msg.image_url) {
              response = await whatsapp.sendImage({
                sessionId: session,
                to,
                text: msg.text,
                media: msg.image_url,
                isGroup: msg.is_group,
              });
            } else {
              response = await whatsapp.sendTextMessage({
                sessionId: session,
                to,
                text: msg.text,
                isGroup: msg.is_group,
              });
            }

            results.push({
              to,
              success: true,
              data: response,
            });
          } catch (err: any) {
            results.push({
              to: msg.to,
              success: false,
              error: err?.message ?? "Unknown error",
            });
          }
        })
      );

      return c.json({
        success: true,
        total: results.length,
        results,
      });
    }
  );

  app.post(
    "/send-document",
    createKeyMiddleware(),
    requestValidator(
      "json",
      sendMessageSchema.merge(
        z.object({
          document_url: z.string(),
          document_name: z.string(),
        })
      )
    ),
    async (c) => {
      const payload = c.req.valid("json");
      const isExist = whatsapp.getSession(payload.session);
      if (!isExist) {
        throw new HTTPException(400, {
          message: "Session does not exist",
        });
      }

      let to = payload.to.trim().replace(/[^0-9]/g, '');

      if (to.startsWith('08')) {
        to = '628' + to.substring(2);
      } else if (to.startsWith('8')) {
        to = '62' + to;
      }
      payload.to = to;


      await whatsapp.sendTyping({
        sessionId: payload.session,
        to: payload.to,
        duration: Math.min(5000, payload.text.length * 100),
        isGroup: payload.is_group,
      });

      const response = await whatsapp.sendDocument({
        sessionId: payload.session,
        to: payload.to,
        text: payload.text,
        media: payload.document_url,
        filename: payload.document_name,
        isGroup: payload.is_group,
      });

      return c.json({
        data: response,
      });
    }
  );

  app.post(
    "/send-sticker",
    createKeyMiddleware(),
    requestValidator(
      "json",
      sendMessageSchema.merge(
        z.object({
          image_url: z.string(),
        })
      )
    ),
    async (c) => {
      const payload = c.req.valid("json");
      const isExist = whatsapp.getSession(payload.session);
      if (!isExist) {
        throw new HTTPException(400, {
          message: "Session does not exist",
        });
      }


      let to = payload.to.trim().replace(/[^0-9]/g, '');

      if (to.startsWith('08')) {
        to = '628' + to.substring(2);
      } else if (to.startsWith('8')) {
        to = '62' + to;
      }
      payload.to = to;

      const response = await whatsapp.sendSticker({
        sessionId: payload.session,
        to: payload.to,
        media: payload.image_url,
        isGroup: payload.is_group,
      });

      return c.json({
        data: response,
      });
    }
  );

  return app;
};
