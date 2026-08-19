-- Limpeza e reorganização das regras de entrega seguindo as definições comerciais
-- 1. Remover regras antigas ou confusas (9999 km, duplicadas, etc)
DELETE FROM public.delivery_rules;

-- 2. Inserir as regras conforme definido no documento comercial
-- Prioridades: Regiões específicas (20) > Faixas de distância (10) > Cidade (5)

INSERT INTO public.delivery_rules (city, region, rule_type, max_distance_km, fee, priority) VALUES
-- Unamar
('Unamar', 'Toda a região', 'fixed', NULL, 15, 20),

-- Cabo Frio - Hospital Jardim Esperança
('Cabo Frio', 'Hospital Jardim Esperança', 'fixed', NULL, 50, 20),

-- Cabo Frio (Geral)
('Cabo Frio', NULL, 'distance', 37, 70, 10),
('Cabo Frio', NULL, 'distance', NULL, 80, 5), -- Acima de 37km (sem limite)

-- São Pedro da Aldeia
('São Pedro da Aldeia', NULL, 'distance', 33, 70, 10),
('São Pedro da Aldeia', NULL, 'distance', NULL, 80, 5),

-- Búzios
('Búzios', NULL, 'distance', 33, 70, 10),
('Búzios', NULL, 'distance', NULL, 80, 5),

-- Rio das Ostras (Regiões específicas somente)
('Rio das Ostras', 'Trevo', 'fixed', NULL, 25, 20),
('Rio das Ostras', 'Costa Azul', 'fixed', NULL, 40, 20),
('Rio das Ostras', 'Âncora', 'fixed', NULL, 50, 20),
('Rio das Ostras', 'Mar do Norte', 'fixed', NULL, 60, 20),

-- Macaé
('Macaé', NULL, 'distance', 40, 100, 10),
('Macaé', NULL, 'distance', NULL, 130, 5);
