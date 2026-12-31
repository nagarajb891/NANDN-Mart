package in.nnmart.product;

import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

/** Version 2.0 starts with an empty product catalogue. Products are added in-app. */
@Component
public class OpeningStockLoader implements CommandLineRunner {
    @Override
    public void run(String... args) {
        // Intentionally no product import: this distribution contains no shop product data.
    }
}
