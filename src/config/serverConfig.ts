import dotenv from 'dotenv'
dotenv.config()

export const serverConfig = {
  port: process.env.PORT ? parseInt(process.env.PORT) : 5960,
};






