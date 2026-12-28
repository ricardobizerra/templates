FROM ruby:3.4-alpine

RUN apk add --no-cache build-base postgresql-dev tzdata git
WORKDIR /app
COPY Gemfile ./
RUN bundle install
COPY . .
EXPOSE 3333
CMD ["bundle", "exec", "rails", "server", "-b", "0.0.0.0", "-p", "3333"]
