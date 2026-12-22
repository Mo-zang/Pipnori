FROM node:22.22.3-alpine
WORKDIR /srv/pipnori
RUN mkdir cache && chown node:node cache
COPY server.mjs releases.mjs ./
COPY public ./public
ENV PIP_BIND=container
USER node
CMD ["node","server.mjs"]
