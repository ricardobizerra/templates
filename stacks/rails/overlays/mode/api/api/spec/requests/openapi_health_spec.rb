require "swagger_helper"

RSpec.describe "Health API", type: :request do
  path "/health" do
    get "Service readiness probe" do
      produces "application/json"
      response "200", "Healthy" do
        run_test!
      end
    end
  end
end
