package com.template.app;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.Map;
import org.junit.jupiter.api.Test;

class HealthControllerTest {
  @Test
  void returnsOkStatus() {
    HealthController controller = new HealthController();
    Map<String, String> body = controller.health();
    assertEquals("ok", body.get("status"));
  }
}
