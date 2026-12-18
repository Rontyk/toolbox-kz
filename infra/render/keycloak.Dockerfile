FROM keycloak/keycloak:26.3.2 AS build
ENV KC_DB=postgres KC_CACHE=local
COPY keycloak-theme/toolbox /opt/keycloak/themes/toolbox
RUN /opt/keycloak/bin/kc.sh build

FROM keycloak/keycloak:26.3.2
COPY --from=build /opt/keycloak/ /opt/keycloak/
COPY keycloak/toolbox-realm.json /opt/keycloak/data/import/toolbox-realm.json
ENV JAVA_OPTS="-Xms64m -Xmx200m -XX:+UseSerialGC -XX:TieredStopAtLevel=1 -XX:ReservedCodeCacheSize=48m -Xss512k -Djava.awt.headless=true"
EXPOSE 8080
ENTRYPOINT ["/opt/keycloak/bin/kc.sh", "start", "--optimized", "--import-realm"]
