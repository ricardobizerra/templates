class HealthController < ApplicationController
  def show
    render json: { status: "ok", service: "app-template-api" }, status: :ok
  end
end
