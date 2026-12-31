package in.nnmart.category;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

@Component
public class CategoryDataInitializer implements ApplicationRunner {
    private final CategoryService categories;
    public CategoryDataInitializer(CategoryService categories) { this.categories = categories; }
    @Override
    public void run(ApplicationArguments args) { categories.seedLegacyCategories(); }
}
